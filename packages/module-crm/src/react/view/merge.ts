import type { CrmMergeView } from '../crm-client.js';

/** The apps a merge moves records in, in words. */
const APP_WORDS: Readonly<Record<string, string>> = {
  pos: 'the point of sale',
  books: 'the books',
  booking: 'booking',
  stock: 'stock',
};

export function mergeAppText(app: string): string {
  return APP_WORDS[app] ?? app;
}

/**
 * What the screen says after a merge (#256): done, with how many records each
 * app moved — or, when an app could not move its records yet, which one, and
 * that asking again finishes it.
 */
export function mergeOutcomeText(outcome: Pick<CrmMergeView, 'completed' | 'done' | 'waitingFor'>): string {
  const moved = outcome.done.filter((step) => step.moved > 0);
  const counts = moved.map((step) => `${step.moved} in ${mergeAppText(step.app)}`).join(', ');
  if (!outcome.completed) {
    const waiting = outcome.waitingFor ? mergeAppText(outcome.waitingFor) : 'an app';
    return `Merged in the CRM, but ${waiting} could not move its records yet. Press “Finish merging” to try again — until then they still show the kept contact.`;
  }
  return counts ? `Merged. Records moved: ${counts}.` : 'Merged. No app had records naming them.';
}
