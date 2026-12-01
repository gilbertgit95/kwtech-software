/**
 * NAME HISTORY, read from the change log (#250): every name a contact or
 * company has had, and from when to when. Renaming is allowed and shows
 * everywhere at once; this is what keeps the old name findable.
 */

/** A change-log row as the history needs it. */
export interface CrmNameChange {
  field: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: Date;
}

export interface CrmNamePeriod {
  name: string;
  /** Null when the record's creation is older than its log. */
  since: Date | null;
  /** Null for the current name. */
  until: Date | null;
}

/**
 * The names, oldest first, ending with the current one. Only renames count; a
 * record never renamed has one period.
 *
 * @param changes the record's log, any order
 * @param current the name it has now — the truth if the log is incomplete
 */
export function crmNameHistory(
  changes: readonly CrmNameChange[],
  current: string,
  createdAt: Date | null,
): readonly CrmNamePeriod[] {
  const renames = changes
    .filter((change) => change.field === 'name' && change.toValue !== null)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  if (renames.length === 0) return [{ name: current, since: createdAt, until: null }];

  const periods: CrmNamePeriod[] = [];
  let since: Date | null = createdAt;
  for (const rename of renames) {
    periods.push({ name: rename.fromValue ?? '', since, until: rename.createdAt });
    since = rename.createdAt;
  }
  periods.push({ name: current, since, until: null });
  return periods.filter((period) => period.name !== '');
}

/** A field compared before and after an edit, as the log records it. */
export interface CrmFieldChange {
  field:
    | 'name'
    | 'note'
    | 'title'
    | 'value'
    | 'label'
    | 'primary'
    // #268. A cleared value is logged as ''.
    | 'country'
    | 'nickname'
    | 'birthday'
    | 'registration_number'
    | 'tax_id';
  fromValue: string;
  toValue: string;
}

/** The fields that really changed — an edit that saves the same text logs nothing. */
export function crmFieldChanges(
  before: Readonly<Partial<Record<CrmFieldChange['field'], string | undefined>>>,
  after: Readonly<Partial<Record<CrmFieldChange['field'], string | undefined>>>,
): readonly CrmFieldChange[] {
  const changes: CrmFieldChange[] = [];
  for (const field of Object.keys(after) as CrmFieldChange['field'][]) {
    const to = after[field];
    const from = before[field];
    if (to === undefined || from === undefined || from === to) continue;
    changes.push({ field, fromValue: from, toValue: to });
  }
  return changes;
}
