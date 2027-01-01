import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WEB_APP_SRC = join(__dirname, '../../web-app/src');

function hasRouteFile(directory: string): boolean {
  if (!existsSync(directory)) return false;
  return readdirSync(directory, { recursive: true, encoding: 'utf8' }).some((file) =>
    /(^|[\\/])route\.ts$/u.test(file),
  );
}

/**
 * The web app's own API routes are in the repository.
 *
 * `/api/backups/download` was once matched by a `backups/` line in .gitignore:
 * it was there for whoever wrote it, never committed, and every released
 * install answered 404. Nothing else fails when a route file is absent,
 * because the catch-all page answers in its place. `proxy.ts` names each of
 * these paths to keep off them, so that list is what must exist.
 */
describe('the web app’s API routes', () => {
  const matcher = /^\s*matcher: .*$/mu.exec(readFileSync(join(WEB_APP_SRC, 'proxy.ts'), 'utf8'))?.[0] ?? '';
  const paths = [...matcher.matchAll(/api\/[\w-]+/gu)].map(([path]) => path);

  it('reads the paths proxy.ts stays off', () => {
    expect(paths).toContain('api/backups');
  });

  it.each(paths)('/%s has a route file', (path) => {
    expect(hasRouteFile(join(WEB_APP_SRC, 'app', path))).toBe(true);
  });
});
