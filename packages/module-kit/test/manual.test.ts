import {
  checkManualCoverage,
  composeManual,
  dedent,
  defineManualChapter,
  type FeatureContribution,
  type ManualChapter,
  manualCoverageMessage,
  manualHref,
  manualPrintHref,
  md,
} from '../src/index.js';

function chapter(overrides: Partial<ManualChapter> = {}): ManualChapter {
  return {
    id: 'payroll',
    title: 'Payroll',
    part: 'sub-apps',
    summary: 'Pay your staff.',
    sections: [
      {
        id: 'employees',
        title: 'Employees',
        summary: 'Who you pay.',
        tutorials: [{ id: 'add-an-employee', title: 'Add an employee', features: ['payroll:write'], body: '1. Go.' }],
      },
    ],
    ...overrides,
  };
}

function feature(key: string, module = 'payroll'): FeatureContribution {
  return { key, module, label: key, description: key };
}

describe('md', () => {
  it('⚠ takes the source indentation off, so an indented body does not become a code block', () => {
    const body = md`
      1. Open **Payroll**.
         Then wait.
      2. Done.
    `;
    expect(body).toBe('1. Open **Payroll**.\n   Then wait.\n2. Done.');
  });

  it('keeps interpolated values', () => {
    const name = 'Payroll';
    expect(md`Open ${name} now`).toBe('Open Payroll now');
  });

  it('ignores blank lines when finding the indentation', () => {
    expect(dedent('\n    a\n\n    b\n')).toBe('a\n\nb');
  });
});

describe('defineManualChapter', () => {
  it('returns a valid chapter unchanged', () => {
    const valid = chapter();
    expect(defineManualChapter(valid)).toBe(valid);
  });

  it('refuses ids that cannot be URL segments, and names them', () => {
    expect(() => defineManualChapter(chapter({ id: 'Pay Roll' }))).toThrow(/"Pay Roll" is not kebab-case/);
  });

  it('refuses a chapter id the manual uses for its own pages', () => {
    expect(() => defineManualChapter(chapter({ id: 'print' }))).toThrow(/is the address of a manual page/);
  });

  it('refuses two tutorials with one anchor in a section', () => {
    const tutorial = { id: 'same', title: 'A', features: [], body: 'x' };
    const broken = chapter({
      sections: [{ id: 's', title: 'S', summary: 'S.', tutorials: [tutorial, { ...tutorial, title: 'B' }] }],
    });
    expect(() => defineManualChapter(broken)).toThrow(/two tutorials in the section have this id/);
  });

  it('refuses an empty section and an undocumented key without a reason', () => {
    const broken = chapter({
      sections: [{ id: 's', title: 'S', summary: 'S.', tutorials: [] }],
      undocumented: [{ key: 'payroll:x', reason: ' ' }],
    });
    expect(() => defineManualChapter(broken)).toThrow(/no tutorials[\s\S]*no reason given/);
  });
});

describe('composeManual', () => {
  it('groups chapters by part, core first, keeping the given order inside each', () => {
    const book = composeManual([
      chapter({ id: 'queue' }),
      chapter({ id: 'getting-started', part: 'core' }),
      chapter({ id: 'tasks' }),
    ]);
    expect(book.parts.map((part) => [part.part, part.chapters.map((c) => c.id)])).toEqual([
      ['core', ['getting-started']],
      ['sub-apps', ['queue', 'tasks']],
    ]);
    expect(book.chapters.map((c) => c.id)).toEqual(['getting-started', 'queue', 'tasks']);
  });

  it('throws on two chapters with one id, as routes do', () => {
    expect(() => composeManual([chapter(), chapter()])).toThrow(/Two manual chapters have the id "payroll"/);
  });
});

describe('checkManualCoverage', () => {
  it('is in step when every declared key is explained or undocumented with a reason', () => {
    const book = composeManual([chapter({ undocumented: [{ key: 'payroll:api', reason: 'No screen.' }] })]);
    const coverage = checkManualCoverage(book, [feature('payroll:write'), feature('payroll:api')]);
    expect(coverage).toEqual({ missing: [], unknown: [] });
    expect(manualCoverageMessage(coverage)).toBeNull();
  });

  it('reports a NEW feature no tutorial explains', () => {
    const coverage = checkManualCoverage(composeManual([chapter()]), [
      feature('payroll:write'),
      feature('payroll:new'),
    ]);
    expect(coverage.missing.map((f) => f.key)).toEqual(['payroll:new']);
    expect(manualCoverageMessage(coverage)).toMatch(/"payroll:new" \(payroll\) has no tutorial/);
  });

  it('reports a key a tutorial names that was REMOVED from the registry', () => {
    const coverage = checkManualCoverage(composeManual([chapter()]), []);
    expect(coverage.unknown).toEqual([{ chapter: 'payroll', key: 'payroll:write' }]);
    expect(manualCoverageMessage(coverage)).toMatch(/renamed or removed/);
  });

  it('does not report the keys of a module whose chapter is pending', () => {
    const coverage = checkManualCoverage(composeManual([]), [feature('queue:call', 'queue')], {
      queue: 'pending #311',
    });
    expect(coverage.missing).toEqual([]);
  });
});

describe('manualHref', () => {
  it('builds the chapter, section and tutorial addresses', () => {
    expect(manualHref('payroll')).toBe('/manual/payroll');
    expect(manualHref('payroll', 'employees')).toBe('/manual/payroll/employees');
    expect(manualHref('payroll', 'employees', 'add-an-employee')).toBe('/manual/payroll/employees#add-an-employee');
  });

  it('builds the printable addresses, whole and one chapter', () => {
    expect(manualPrintHref()).toBe('/manual/print');
    expect(manualPrintHref('payroll')).toBe('/manual/print/payroll');
  });
});
