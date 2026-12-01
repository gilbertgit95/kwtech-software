import { planBooksPersonContact } from '../src/seed/seeders/crm-books-people.js';

describe('an investor or borrower as the CRM contact it becomes (#253)', () => {
  it('a free-text contact that is clearly a phone or an e-mail becomes one', () => {
    const plan = planBooksPersonContact('Jun', ['0917 123 4567', 'jun@example.ph'], null, 'Main books');
    expect(plan.details.map((detail) => [detail.kind, detail.value])).toEqual([
      ['mobile', '0917 123 4567'],
      ['email', 'jun@example.ph'],
    ]);
    expect(plan.note).toBe('');
  });

  it('⚠ anything else is kept in the note as typed, marked with where it came from', () => {
    const plan = planBooksPersonContact('Jun', ['ask at the bakery'], 'Cousin of Ana', 'Main books');
    expect(plan.details).toEqual([]);
    expect(plan.note).toBe('From Main books: Cousin of Ana\nContact: ask at the bakery');
  });

  it('each distinct contact line once, across a borrower’s loans', () => {
    const plan = planBooksPersonContact('Jun', ['0917 123 4567', ' 0917 123 4567 ', null, ''], null, 'Main books');
    expect(plan.details).toHaveLength(1);
  });
});
