import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

/**
 * Every `@kwtech/*` dependency, derived from package.json rather than listed.
 *
 * These packages ship TypeScript compiled to dist/, but their React
 * entrypoints carry 'use client' and JSX that Next must process itself for the
 * client/server boundary to be drawn correctly. Forgetting one does not fail
 * the build — it fails at render with "Element type is invalid", pointing
 * nowhere near the missing entry.
 *
 * Deriving it means adopting a module is a dependency and nothing else. A
 * hand-kept list is a second place to remember, and the whole point of the
 * module pattern is that there should not be one.
 */
function workspacePackages(): string[] {
  const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  return Object.keys(manifest.dependencies ?? {}).filter((name) => name.startsWith('@kwtech/'));
}

/**
 * Addresses a phone on the same network may open the DEV server from.
 *
 * `next dev` answers its own script chunks with 403 for any origin but
 * `localhost`. A phone at `http://10.0.254.33:8081` then gets the page's HTML
 * and none of the chunks it loads later, so it looks right and nothing on it
 * works — no error a person would read, only a page that ignores taps.
 *
 * The private ranges, not one machine's address: a laptop's address changes
 * with the network it joins, and a hard-coded one would be wrong at the next
 * café. `*.local` is the Mac's own name on the network (`name.local`). Next
 * matches segment by segment, so `172.*.*.*` is wider than 172.16/12 —
 * harmless for a development server. Ignored entirely by `next build`/`start`.
 */
const LAN_DEV_ORIGINS = ['10.*.*.*', '192.168.*.*', '172.*.*.*', '*.local'];

/**
 * Next's `standalone` output, ONLY for the Docker image (#213): the build
 * there sets `NEXT_OUTPUT=standalone`, and gets a folder with `server.js` and
 * just the node_modules it needs, so the image carries no source and no
 * other app. Everywhere else (`next build`, `next start`, pm2) it is unset
 * and nothing changes.
 *
 * ⚠ The trace root is the REPOSITORY, not this app: the workspace packages
 * live in `packages/`, and traced from here they would be left out, so the
 * image would boot and fail on the first page that imports one.
 */
const standalone = process.env.NEXT_OUTPUT === 'standalone';

/**
 * Paged.js, the manual's PDF layout (#308), from its PREBUILT bundle.
 *
 * Its package points bundlers at `src/`, whose old CommonJS dependencies
 * (es5-ext's string shims) come out of Turbopack's CommonJS interop broken:
 * the layout fails at once with "contains.call is not a function". The
 * `dist/paged.esm.js` bundle has those dependencies already compiled in, and
 * the package's `exports` do not offer it, hence an alias to the file.
 */
const PAGEDJS_BUNDLE = './node_modules/pagedjs/dist/paged.esm.js';

const nextConfig: NextConfig = {
  transpilePackages: workspacePackages(),
  allowedDevOrigins: LAN_DEV_ORIGINS,
  turbopack: { resolveAlias: { pagedjs: PAGEDJS_BUNDLE } },
  ...(standalone
    ? { output: 'standalone', outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)) }
    : {}),
};

export default nextConfig;
