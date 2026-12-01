import type { CrmRefusal } from '../types.js';
import { CRM_NAME_MAX, CRM_NOTE_MAX, CRM_TITLE_MAX } from './names.js';
import { CRM_COMPANY_NUMBER_MAX, CRM_NICKNAME_MAX } from './profile.js';

/**
 * Every refusal's sentence, as the screen shows it: why, and what to do next.
 *
 * ⚠ The app sees only the MESSAGE (`formatError` strips `extensions` in
 * production), so the one a screen must recognise — a conflict — is exported
 * as a constant and compared.
 */
export const CRM_CONFLICT_MESSAGE =
  'Someone else changed this while you were editing. Reload to see their change, then make yours again.';

export const CRM_NOT_FOUND_MESSAGE = 'That record is not in this organization’s CRM.';

/** Adds per person per minute, across contacts and companies. */
export const CRM_ADDS_PER_MINUTE = 30;

export const CRM_REFUSAL_MESSAGES: Readonly<Record<CrmRefusal, string>> = {
  not_signed_in: 'Your session has ended. Sign in again.',
  not_found: CRM_NOT_FOUND_MESSAGE,
  conflict: CRM_CONFLICT_MESSAGE,
  archived: 'That record is archived. Someone who manages the CRM can restore it first.',
  // The limit's own sentence is written by `limitReachedText` with the numbers; this is its fallback.
  limit_reached: 'Your organization has reached the most contacts its plan keeps.',
  throttled: `You have added ${CRM_ADDS_PER_MINUTE} records in the last minute. Wait a moment, then add the next one.`,
  invalid_name: `A name is needed, at most ${CRM_NAME_MAX} characters, with no invisible formatting.`,
  invalid_note: `A note can be at most ${CRM_NOTE_MAX} characters.`,
  invalid_title: `A title can be at most ${CRM_TITLE_MAX} characters.`,
  invalid_country: 'Pick the country from the list, or leave it empty.',
  invalid_nickname: `A nickname can be at most ${CRM_NICKNAME_MAX} characters, with no invisible formatting.`,
  invalid_birthday:
    'That day does not exist. Pick a day and a month; the year is optional and cannot be in the future.',
  invalid_company_number: `An org number or TIN is at most ${CRM_COMPANY_NUMBER_MAX} letters and digits; spaces, dashes, dots and slashes are fine.`,
  invalid_detail: 'One of the details could not be kept. Check the line marked under it.',
  invalid_owner: 'A detail belongs to the person, the person at a company, or the company — exactly one.',
  already_linked: 'That person is already linked to that company.',
  invalid_merge: 'Those two cannot be merged: pick two different people, and keep one who has not been merged away.',
  already_merged: 'That contact was already merged into somebody else. Open the one it was merged into.',
};

/** True when an error message is the conflict refusal, so a screen offers Reload rather than a retry. */
export function isCrmConflict(message: string | null | undefined): boolean {
  return message === CRM_CONFLICT_MESSAGE;
}
