import { type ManualAccess, manualAccessNote, manualChapterLimits } from '../src/index.js';

const ACCESS: ManualAccess = {
  roles: [
    { key: 'super-admin', label: 'Super admin', level: 'app' },
    { key: 'support', label: 'Support', level: 'app' },
    { key: 'owner', label: 'Organization owner', level: 'organization' },
    { key: 'ws-admin', label: 'Workspace admin', level: 'workspace' },
    { key: 'staff', label: 'Staff', level: 'workspace' },
  ],
  plans: [
    { key: 'free', label: 'Free' },
    { key: 'pro', label: 'Pro' },
  ],
  features: {
    'pay:write': {
      key: 'pay:write',
      label: 'Edit pay',
      module: 'pay',
      level: 'workspace',
      roles: ['super-admin', 'owner', 'ws-admin'],
      everyone: false,
      plans: ['pro'],
    },
    'pay:read': {
      key: 'pay:read',
      label: 'See pay',
      module: 'pay',
      level: 'workspace',
      roles: ['ws-admin', 'staff'],
      everyone: false,
      plans: ['free', 'pro'],
    },
    'account:edit': {
      key: 'account:edit',
      label: 'Edit your profile',
      module: 'auth',
      level: 'app',
      roles: ['super-admin'],
      everyone: true,
      plans: [],
    },
    'users:read': {
      key: 'users:read',
      label: 'Read users',
      module: 'auth',
      level: 'app',
      roles: ['super-admin', 'support'],
      everyone: false,
      plans: [],
    },
    'pay:secret': {
      key: 'pay:secret',
      label: 'Secret',
      module: 'pay',
      level: 'organization',
      roles: [],
      everyone: false,
      plans: [],
    },
  },
  limits: [
    {
      key: 'pay:runs',
      module: 'pay',
      label: 'Pay runs',
      description: 'How many runs a month.',
      source: 'plan',
      values: [
        { holder: 'free', value: 2 },
        { holder: 'pro', value: null },
      ],
    },
    { key: 'chat:groups', module: 'chat', label: 'Groups', description: 'How many.', source: 'role', values: [] },
  ],
};

describe('manualAccessNote', () => {
  it('says nothing for a tutorial that names no key', () => {
    expect(manualAccessNote([], ACCESS)).toEqual({ kind: 'none' });
  });

  it('⚠ says it does not know when the answer could not be loaded, rather than guessing', () => {
    expect(manualAccessNote(['pay:write'], null)).toEqual({ kind: 'unknown' });
    expect(manualAccessNote(['pay:gone'], ACCESS)).toEqual({ kind: 'unknown' });
  });

  it("names a shop's roles for a workspace key, never the platform's own staff", () => {
    const note = manualAccessNote(['pay:write'], ACCESS);
    expect(note).toEqual({
      kind: 'features',
      items: [
        {
          label: 'Edit pay',
          who: 'By default, the Organization owner and Workspace admin roles.',
          plans: 'The Pro plan.',
          next: expect.stringMatching(/^Missing\? Ask your workspace admin or your organization’s owner/),
        },
      ],
    });
  });

  it('says "Every plan" when every plan includes it', () => {
    const note = manualAccessNote(['pay:read'], ACCESS);
    expect(note.kind === 'features' ? note.items[0]?.plans : null).toBe('Every plan.');
  });

  it('says everyone with an account, with no plans, for what every account holds', () => {
    const note = manualAccessNote(['account:edit'], ACCESS);
    expect(note.kind === 'features' ? note.items[0] : null).toMatchObject({
      who: 'Everyone with an account.',
      plans: null,
    });
  });

  it('names the app-level roles for an app-level key, and sends the reader to whoever runs the app', () => {
    const note = manualAccessNote(['users:read'], ACCESS);
    expect(note.kind === 'features' ? note.items[0] : null).toMatchObject({
      who: 'The people who run the app: Super admin and Support.',
      plans: null,
      next: 'Ask whoever runs the app to do it for you.',
    });
  });

  it('says plainly when no built-in role or plan includes it', () => {
    const note = manualAccessNote(['pay:secret'], ACCESS);
    expect(note.kind === 'features' ? note.items[0] : null).toMatchObject({
      who: expect.stringMatching(/^No built-in role includes it\. An owner can add it/),
      plans: 'No plan you can choose includes it. Ask whoever runs the app.',
      next: expect.stringMatching(/organization’s owner/),
    });
  });

  it('gives one line per key when a tutorial needs several', () => {
    const note = manualAccessNote(['pay:read', 'pay:write'], ACCESS);
    expect(note.kind === 'features' ? note.items.map((item) => item.label) : []).toEqual(['See pay', 'Edit pay']);
  });
});

describe('manualChapterLimits', () => {
  it("lists the caps of the chapter's modules, per plan, with No limit for an uncapped plan", () => {
    expect(manualChapterLimits(['pay:write'], ACCESS)).toEqual([
      {
        label: 'Pay runs',
        description: 'How many runs a month.',
        by: 'Plan',
        rows: [
          { holder: 'Free', value: '2' },
          { holder: 'Pro', value: 'No limit' },
        ],
      },
    ]);
  });

  it("leaves out other modules' caps, caps nobody sets, and everything when the answer is missing", () => {
    expect(manualChapterLimits(['account:edit'], ACCESS)).toEqual([]);
    expect(manualChapterLimits(['pay:write'], null)).toEqual([]);
  });
});
