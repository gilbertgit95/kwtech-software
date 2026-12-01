/**
 * The questions this module needs answered and cannot answer itself. Names
 * belong to `module-auth`, and a module may not import a module (PLAN §9).
 */

export interface CrmPerson {
  userId: string;
  displayName: string;
}

/**
 * Account names for the change log ("Renamed by Ana"). Every reader is a
 * signed-in member holding `crm:manage`.
 *
 * UNBOUND means no names: the log says "a member". An id it does not know is
 * left out of the answer.
 */
export interface CrmPeopleDirectory {
  describe(userIds: readonly string[]): Promise<readonly CrmPerson[]>;
}
