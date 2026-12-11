import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modulesMissingTheirManual, optOutReason } from '../check-manual.mjs';

const own = () => true;

test('a screen changed without its manual is named, with the folder to update', () => {
  assert.deepEqual(modulesMissingTheirManual(['packages/module-task/src/react/pages/board-page.tsx'], own), [
    { module: 'module-task', manualDir: 'packages/module-task/src/manual/' },
  ]);
});

test('a screen changed with its manual, or its pictures, passes', () => {
  const react = 'packages/module-task/src/react/pages/board-page.tsx';
  assert.deepEqual(modulesMissingTheirManual([react, 'packages/module-task/src/manual/01-boards.ts'], own), []);
  assert.deepEqual(
    modulesMissingTheirManual([react, 'apps/web-app/public/manual-images/tasks/boards/x--y.png'], own),
    [],
  );
});

test("only the module that changed is asked for: another module's manual does not count", () => {
  const missing = modulesMissingTheirManual(
    ['packages/module-task/src/react/a.tsx', 'packages/module-note/src/manual/01-notes.ts'],
    own,
  );
  assert.deepEqual(
    missing.map((m) => m.module),
    ['module-task'],
  );
});

test("a module without its own chapter is answered by the app's", () => {
  const changed = ['packages/module-app-hub/src/react/components/tab-bar.tsx'];
  assert.equal(modulesMissingTheirManual(changed, () => false)[0]?.manualDir, 'apps/web-app/src/manual/');
  assert.deepEqual(
    modulesMissingTheirManual([...changed, 'apps/web-app/src/manual/getting-started.ts'], () => false),
    [],
  );
});

test('server and domain changes, and module-kit, ask for nothing', () => {
  assert.deepEqual(
    modulesMissingTheirManual(
      [
        'packages/module-task/src/server/task.service.ts',
        'packages/module-task/src/domain/due.ts',
        'packages/module-kit/src/react/x.tsx',
      ],
      own,
    ),
    [],
  );
});

test('the opt-out needs a reason', () => {
  assert.equal(optOutReason('Fixes a colour.\n\nManual: none — styling only\n'), 'styling only');
  assert.equal(optOutReason('manual: none - a fix the steps do not mention'), 'a fix the steps do not mention');
  assert.equal(optOutReason('Manual: none —'), null);
  assert.equal(optOutReason('Manual: none'), null);
  assert.equal(optOutReason(''), null);
  assert.equal(optOutReason(undefined), null);
});
