import { payrollRefusalMessage } from '../domain/refusals.js';
import type { PayrollRefusal } from '../types.js';

/**
 * One error type for every refusal a payroll operation makes. A REASON CODE
 * and a sentence: the app sees only the message (`formatError` strips
 * `extensions` in production), so the message is what a person acts on.
 */
export class PayrollWriteError extends Error {
  constructor(
    readonly reason: PayrollRefusal,
    message: string,
    readonly detail: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'PayrollWriteError';
  }
}

/** The error for a refusal, in its one sentence — or a more exact one the service wrote. */
export function payrollError(
  reason: PayrollRefusal,
  message?: string,
  detail: Record<string, unknown> = {},
): PayrollWriteError {
  return new PayrollWriteError(reason, message ?? payrollRefusalMessage(reason), detail);
}

/** Unwraps a domain `prepare*` result, throwing its refusal. */
export function unwrap<T extends object>(result: T | { refused: PayrollRefusal }): T {
  if ('refused' in result) throw payrollError(result.refused);
  return result;
}

/** A unique violation, detected structurally (no `@prisma/client` here). */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}
