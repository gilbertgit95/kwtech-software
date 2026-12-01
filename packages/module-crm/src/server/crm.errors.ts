import { CRM_REFUSAL_MESSAGES } from '../domain/refusals.js';
import type { CrmRefusal } from '../types.js';

/**
 * One error type for every refusal a CRM operation makes: a reason code and a
 * sentence for the screen.
 */
export class CrmWriteError extends Error {
  constructor(
    readonly reason: CrmRefusal,
    message: string,
    readonly detail: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'CrmWriteError';
  }
}

/** The standard sentence for a reason. */
export function crmRefusal(reason: CrmRefusal, detail: Record<string, unknown> = {}): CrmWriteError {
  return new CrmWriteError(reason, CRM_REFUSAL_MESSAGES[reason], detail);
}

/** A unique violation, detected structurally: modules never import `@prisma/client`. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}
