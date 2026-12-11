/**
 * The user manual's contract (#302, #307): how a module writes its chapter and
 * how an app composes the chapters into one book.
 *
 * ## The levels, as a book
 *
 *   Part      → 'core' | 'sub-apps'
 *    Chapter  → one core area or one sub-app            (Payroll)
 *     Section → one tab or area of it, named as on screen (Employees)
 *      Tutorial → one task, step by step                (Add an employee)
 *
 * ## Why typed, with the text in Markdown
 *
 * The words are plain Markdown, so updating a tutorial is a text edit. The
 * frame around them is typed, so the manual cannot quietly fall behind the app:
 *
 * - A tutorial names the feature keys it explains (`features`), written as the
 *   module's constants (`PAYROLL_FEATURE.employeesWrite`). A key that is renamed
 *   or REMOVED stops compiling, and the section has to be looked at.
 * - `checkManualCoverage` compares the composed book with the composed feature
 *   registries. A NEW feature that no tutorial explains, and that is not
 *   listed as deliberately undocumented, is reported, and the app refuses to
 *   build its manual (see `apps/web-app/src/manual.ts`).
 *
 * The alternative — Markdown files read from disk — was the first plan and
 * does not reach the app: a module publishes `dist` only, and nothing would
 * tie a page of prose to the key it describes.
 *
 * Pure data, no framework: a module exports its chapter from its own
 * `./manual` subpath, so the prose stays out of the server bundle and out of
 * every page that is not the manual.
 */

import type { FeatureContribution, FeatureLevel } from './types.js';

/** The two halves of the book: what everyone meets, then the sub-apps. */
export type ManualPart = 'core' | 'sub-apps';

/** Part headings, in book order. */
export const MANUAL_PARTS: readonly { part: ManualPart; title: string }[] = [
  { part: 'core', title: 'Core' },
  { part: 'sub-apps', title: 'Sub-apps' },
];

/** One task, step by step: "Add an employee". */
export interface ManualTutorial {
  /** The anchor: `/manual/<chapter>/<section>#<id>`. kebab-case. */
  id: string;
  title: string;
  /**
   * The feature keys this tutorial explains, as the module's constants. Empty
   * for a tutorial no key guards (changing the theme).
   */
  features: readonly string[];
  /**
   * The steps and notes, Markdown (GitHub flavour). Write it with `md`. A
   * screenshot goes where `![What it shows](shot:<id>)` stands; one declared
   * and not placed comes after the text.
   */
  body: string;
  /** The pictures, taken by `pnpm manual:screenshots` (#310), never by hand. */
  screenshots?: readonly ManualScreenshot[];
}

/**
 * Something on the page, found the way a person finds it: by its role and
 * name, its label, or its words. A CSS selector only as the last resort,
 * because it breaks when the markup changes and the screen does not.
 */
export type ManualLocator = { role: string; name: string } | { label: string } | { text: string } | { css: string };

/** One thing done before the picture is taken, in order. */
export type ManualScreenshotStep =
  | { click: ManualLocator }
  | { fill: ManualLocator; value: string }
  | { press: string }
  | { hover: ManualLocator }
  | { waitFor: ManualLocator };

/**
 * One screenshot, declared beside the tutorial that shows it (#310).
 *
 * The script opens `path` as the E2E Manual organization's owner (or signed
 * out), with a fixed window, theme and clock, does the `steps`, and saves the
 * picture at `manualScreenshotFile(...)`. Declared as DATA so the script and
 * the manual read one list, and a refresh can be run for one chapter, section
 * or tutorial.
 */
export interface ManualScreenshot {
  /** Unique in its tutorial; part of the file name. kebab-case. */
  id: string;
  /** What it shows, for a reader who cannot see it. */
  alt: string;
  /**
   * The page. `:organizationId` and `:workspaceId` are the E2E Manual
   * organization's and workspace's ids.
   */
  path: string;
  /** Default `owner`: the E2E Manual organization's owner, also its workspace's admin. */
  as?: 'owner' | 'signed-out';
  /** Default `desktop` (1280 × 800); `phone` is 390 × 844. */
  viewport?: 'desktop' | 'phone';
  steps?: readonly ManualScreenshotStep[];
  /** Only this part of the page, instead of the whole window. */
  clip?: ManualLocator;
}

/** One tab or area, under the name the person sees on screen. */
export interface ManualSection {
  /** `/manual/<chapter>/<id>`. kebab-case. */
  id: string;
  title: string;
  /** One sentence under the heading and in the contents. */
  summary: string;
  tutorials: readonly ManualTutorial[];
}

/** A key a module chose not to explain, and why: it has no screen of its own. */
export interface ManualUndocumented {
  key: string;
  reason: string;
}

/** One core area or one sub-app. */
export interface ManualChapter {
  /** `/manual/<id>`. kebab-case. */
  id: string;
  title: string;
  part: ManualPart;
  /** One sentence for the contents. */
  summary: string;
  sections: readonly ManualSection[];
  /**
   * Keys that need no tutorial, each with its reason (an API-only key, one
   * another tutorial covers by name). Never a way to put writing off: a
   * module whose chapter is not written yet is listed as PENDING by the app.
   */
  undocumented?: readonly ManualUndocumented[];
}

/** kebab-case: the ids are URL segments and anchors. */
const MANUAL_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Chapter ids the manual's own pages use as a path segment (`/manual/print`,
 * the PDF, #308). A chapter with one of these ids could never be opened.
 */
export const MANUAL_RESERVED_IDS: readonly string[] = ['print'];

/**
 * Markdown written inside TypeScript, with the indentation of the source taken
 * off, so a body can sit indented in its file and still parse: four leading
 * spaces would otherwise make every line a code block.
 *
 *   body: md`
 *     1. Open **Payroll** on the Apps page.
 *     2. Choose **Add employee**.
 *   `,
 */
export function md(strings: TemplateStringsArray, ...values: readonly unknown[]): string {
  let text = strings[0] ?? '';
  for (let i = 0; i < values.length; i += 1) text += String(values[i]) + (strings[i + 1] ?? '');
  return dedent(text);
}

/** Drop the first and last blank lines and the smallest indentation every other line shares. */
export function dedent(text: string): string {
  const lines = text.replace(/\t/g, '  ').split('\n');
  while (lines.length > 0 && (lines[0] ?? '').trim() === '') lines.shift();
  while (lines.length > 0 && (lines[lines.length - 1] ?? '').trim() === '') lines.pop();
  const indents = lines.filter((line) => line.trim() !== '').map((line) => line.length - line.trimStart().length);
  const cut = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(cut).trimEnd()).join('\n');
}

/**
 * A chapter, checked when the module is loaded: ids kebab-case and unique at
 * each level, titles and bodies not empty. A mistake fails the module's own
 * tests rather than a page somebody opens.
 */
export function defineManualChapter(chapter: ManualChapter): ManualChapter {
  const problems = manualChapterProblems(chapter);
  if (problems.length > 0) {
    throw new Error(`The manual chapter "${chapter.id}" is not valid:\n- ${problems.join('\n- ')}`);
  }
  return chapter;
}

/** Everything wrong with one chapter, as sentences; empty when it is fine. */
export function manualChapterProblems(chapter: ManualChapter): string[] {
  const problems: string[] = [];
  if (!MANUAL_ID.test(chapter.id)) problems.push(`its id "${chapter.id}" is not kebab-case.`);
  if (MANUAL_RESERVED_IDS.includes(chapter.id))
    problems.push(`its id "${chapter.id}" is the address of a manual page.`);
  if (!chapter.title.trim()) problems.push('it has no title.');
  if (!chapter.summary.trim()) problems.push('it has no summary.');
  const sectionIds = new Set<string>();
  for (const section of chapter.sections) {
    const where = `section "${section.id}"`;
    if (!MANUAL_ID.test(section.id)) problems.push(`${where}: the id is not kebab-case.`);
    if (sectionIds.has(section.id)) problems.push(`${where}: two sections have this id.`);
    sectionIds.add(section.id);
    if (!section.title.trim()) problems.push(`${where}: no title.`);
    if (!section.summary.trim()) problems.push(`${where}: no summary.`);
    if (section.tutorials.length === 0) problems.push(`${where}: no tutorials.`);
    const tutorialIds = new Set<string>();
    for (const tutorial of section.tutorials) {
      const at = `${where}, tutorial "${tutorial.id}"`;
      if (!MANUAL_ID.test(tutorial.id)) problems.push(`${at}: the id is not kebab-case.`);
      if (tutorialIds.has(tutorial.id)) problems.push(`${at}: two tutorials in the section have this id.`);
      tutorialIds.add(tutorial.id);
      if (!tutorial.title.trim()) problems.push(`${at}: no title.`);
      if (!tutorial.body.trim()) problems.push(`${at}: no text.`);
      const shotIds = new Set<string>();
      for (const shot of tutorial.screenshots ?? []) {
        if (!MANUAL_ID.test(shot.id)) problems.push(`${at}, screenshot "${shot.id}": the id is not kebab-case.`);
        if (shotIds.has(shot.id)) problems.push(`${at}, screenshot "${shot.id}": two screenshots have this id.`);
        shotIds.add(shot.id);
        if (!shot.alt.trim()) problems.push(`${at}, screenshot "${shot.id}": no alt text.`);
        if (!shot.path.startsWith('/')) problems.push(`${at}, screenshot "${shot.id}": the path must start with /.`);
      }
      for (const id of placedShots(tutorial.body)) {
        if (!shotIds.has(id)) problems.push(`${at}: the text places shot:${id}, which is not declared.`);
      }
    }
  }
  for (const entry of chapter.undocumented ?? []) {
    if (!entry.reason.trim()) problems.push(`undocumented "${entry.key}": no reason given.`);
  }
  return problems;
}

/** The composed book: chapters in order, grouped by part. */
export interface ManualBook {
  chapters: readonly ManualChapter[];
  parts: readonly { part: ManualPart; title: string; chapters: readonly ManualChapter[] }[];
}

/**
 * The chapters as one book, in the order given within each part.
 *
 * Throws on two chapters with one id, as `composeRoutes` throws on two routes
 * with one path: the second would be unreachable, and silently so.
 */
export function composeManual(chapters: readonly ManualChapter[]): ManualBook {
  const seen = new Set<string>();
  for (const chapter of chapters) {
    if (seen.has(chapter.id)) throw new Error(`Two manual chapters have the id "${chapter.id}".`);
    seen.add(chapter.id);
    const problems = manualChapterProblems(chapter);
    if (problems.length > 0) {
      throw new Error(`The manual chapter "${chapter.id}" is not valid:\n- ${problems.join('\n- ')}`);
    }
  }
  const parts = MANUAL_PARTS.map(({ part, title }) => ({
    part,
    title,
    chapters: chapters.filter((chapter) => chapter.part === part),
  }));
  return { chapters: parts.flatMap((part) => part.chapters), parts };
}

/** What the manual and the registries disagree on. Both lists empty means in step. */
export interface ManualCoverage {
  /** Declared features no tutorial explains, not marked undocumented, in no pending module. */
  missing: readonly FeatureContribution[];
  /** Keys a tutorial or an `undocumented` entry names that no module declares (removed, or a typo). */
  unknown: readonly { chapter: string; key: string }[];
}

/**
 * Does the book explain every feature the app declares?
 *
 * `pending` lists the modules whose chapter is not written yet (module key →
 * why, usually the issue that will write it): their keys are not reported as
 * missing. Their keys named somewhere are still checked as known.
 */
export function checkManualCoverage(
  book: Pick<ManualBook, 'chapters'>,
  features: readonly FeatureContribution[],
  pending: Readonly<Record<string, string>> = {},
): ManualCoverage {
  const declared = new Set(features.map((feature) => feature.key));
  const explained = new Set<string>();
  const unknown: { chapter: string; key: string }[] = [];
  for (const chapter of book.chapters) {
    const named = [
      ...chapter.sections.flatMap((section) => section.tutorials.flatMap((tutorial) => tutorial.features)),
      ...(chapter.undocumented ?? []).map((entry) => entry.key),
    ];
    for (const key of named) {
      explained.add(key);
      if (!declared.has(key)) unknown.push({ chapter: chapter.id, key });
    }
  }
  const missing = features.filter((feature) => !explained.has(feature.key) && pending[feature.module] === undefined);
  return { missing, unknown };
}

/** A coverage report as one message naming each fix, or null when in step. */
export function manualCoverageMessage(coverage: ManualCoverage): string | null {
  if (coverage.missing.length === 0 && coverage.unknown.length === 0) return null;
  const lines = ['The user manual is out of step with the features the app declares (#302).'];
  for (const feature of coverage.missing) {
    lines.push(
      `- "${feature.key}" (${feature.module}) has no tutorial: explain it in that module's manual chapter, or list it under \`undocumented\` with a reason.`,
    );
  }
  for (const { chapter, key } of coverage.unknown) {
    lines.push(`- chapter "${chapter}" names "${key}", which no module declares: it was renamed or removed.`);
  }
  return lines.join('\n');
}

/** The printable manual, whole or one chapter, which opens the print dialog for "Save as PDF" (#308). */
export function manualPrintHref(chapter?: string): string {
  return chapter ? `/manual/print/${encodeURIComponent(chapter)}` : '/manual/print';
}

/** Where a tutorial lives: `/manual/<chapter>/<section>#<tutorial>`. */
export function manualHref(chapter: string, section?: string, tutorial?: string): string {
  if (!section) return `/manual/${encodeURIComponent(chapter)}`;
  const path = `/manual/${encodeURIComponent(chapter)}/${encodeURIComponent(section)}`;
  return tutorial ? `${path}#${encodeURIComponent(tutorial)}` : path;
}

/*
 * ── Who can use it (#309) ───────────────────────────────────────────────────
 *
 * What the manual says under each tutorial about access: the BUILT-IN roles
 * that hold a feature and the public plans that include it, generated, never
 * typed, so a note cannot drift from what the app grants. The web server
 * builds it (it alone knows the roles and plans); the manual words it.
 */

/** A built-in role, as the manual names it. */
export interface ManualAccessRole {
  key: string;
  label: string;
  level: FeatureLevel;
}

/** A plan an organization can choose, as the manual names it. Private plans are left out. */
export interface ManualAccessPlan {
  key: string;
  label: string;
}

/** One feature: who holds it by default. */
export interface ManualFeatureAccess {
  key: string;
  label: string;
  module: string;
  level: FeatureLevel;
  /** Keys of the built-in roles that hold it. */
  roles: readonly string[];
  /** Held by the role every account gets: anybody signed in can do it. */
  everyone: boolean;
  /** Keys of the public plans that include it. Empty for an app-level key: no plan sells one. */
  plans: readonly string[];
}

/** One cap and its value per plan (plan-sourced) or per built-in role (role-sourced). */
export interface ManualLimitAccess {
  key: string;
  module: string;
  label: string;
  description: string;
  source: 'plan' | 'role';
  /** In the order of `ManualAccess.plans` or `.roles`; `null` is no cap. */
  values: readonly { holder: string; value: number | null }[];
}

/** The whole answer of `GET /api/v1/manual/access`. */
export interface ManualAccess {
  roles: readonly ManualAccessRole[];
  plans: readonly ManualAccessPlan[];
  features: Readonly<Record<string, ManualFeatureAccess>>;
  limits: readonly ManualLimitAccess[];
}

/*
 * ── Screenshots (#310) ──────────────────────────────────────────────────────
 */

/** Where the screenshots live, under the web app's `public/`, so they ship in every build as they are. */
export const MANUAL_IMAGES_DIR = 'manual-images';

/** `shot:<id>` inside a Markdown image: `![alt](shot:<id>)`. */
const PLACED_SHOT = /\]\(shot:([a-z0-9-]+)\)/g;

function placedShots(body: string): string[] {
  return [...body.matchAll(PLACED_SHOT)].map((match) => match[1] ?? '');
}

/** A screenshot's file, relative to `public/`: `manual-images/<chapter>/<section>/<tutorial>--<id>.png`. */
export function manualScreenshotFile(chapter: string, section: string, tutorial: string, id: string): string {
  return `${MANUAL_IMAGES_DIR}/${chapter}/${section}/${tutorial}--${id}.png`;
}

/**
 * A tutorial's text, ready to render: each `shot:<id>` replaced by its
 * picture's address, and any screenshot not placed in the text added after it.
 * Replaced BEFORE rendering because the Markdown renderer drops a link with a
 * scheme it does not know, which `shot:` is.
 */
export function manualTutorialBody(chapter: string, section: string, tutorial: ManualTutorial): string {
  const url = (id: string): string => `/${manualScreenshotFile(chapter, section, tutorial.id, id)}`;
  const placed = new Set(placedShots(tutorial.body));
  const body = tutorial.body.replace(PLACED_SHOT, (_match, id: string) => `](${url(id)})`);
  const rest = (tutorial.screenshots ?? [])
    .filter((shot) => !placed.has(shot.id))
    .map((shot) => `![${shot.alt}](${url(shot.id)})`);
  return rest.length === 0 ? body : `${body}\n\n${rest.join('\n\n')}`;
}

/** One screenshot to take, with where it belongs and where it is saved. */
export interface ManualScreenshotJob extends ManualScreenshot {
  chapter: string;
  section: string;
  tutorial: string;
  /** Relative to the web app's `public/`. */
  file: string;
}

/** Every screenshot of the book, in book order. */
export function manualScreenshotJobs(book: Pick<ManualBook, 'chapters'>): ManualScreenshotJob[] {
  return book.chapters.flatMap((chapter) =>
    chapter.sections.flatMap((section) =>
      section.tutorials.flatMap((tutorial) =>
        (tutorial.screenshots ?? []).map((shot) => ({
          ...shot,
          chapter: chapter.id,
          section: section.id,
          tutorial: tutorial.id,
          file: manualScreenshotFile(chapter.id, section.id, tutorial.id, shot.id),
        })),
      ),
    ),
  );
}

/**
 * Does `job` fall under `only` (`<chapter>`, `<chapter>/<section>` or
 * `<chapter>/<section>/<tutorial>`)? How one PR refreshes only the pictures of
 * what it changed. No filter takes everything.
 */
export function manualScreenshotSelected(job: ManualScreenshotJob, only: string | undefined): boolean {
  if (!only) return true;
  const [chapter, section, tutorial] = only.split('/');
  if (chapter && job.chapter !== chapter) return false;
  if (section && job.section !== section) return false;
  if (tutorial && job.tutorial !== tutorial) return false;
  return true;
}

/**
 * The pictures the book needs and has not got, and the ones it has and no
 * longer needs (left over after a tutorial or screenshot was removed). `files`
 * are the `.png`s found under `public/manual-images`, relative to `public/`.
 */
export function checkManualScreenshots(
  book: Pick<ManualBook, 'chapters'>,
  files: readonly string[],
): { missing: readonly string[]; orphaned: readonly string[] } {
  const wanted = new Set(manualScreenshotJobs(book).map((job) => job.file));
  const present = new Set(files);
  return {
    missing: [...wanted].filter((file) => !present.has(file)),
    orphaned: [...present].filter((file) => !wanted.has(file)),
  };
}
