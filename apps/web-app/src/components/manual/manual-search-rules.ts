import { type ManualBook, manualHref } from '@kwtech/module-kit';

/** One tutorial, flattened for the search box. */
export interface ManualSearchEntry {
  href: string;
  title: string;
  /** "Getting started › Signing in", under the title. */
  trail: string;
  /** Lower-cased title, section, chapter and text, searched as one. */
  haystack: string;
}

/** Every tutorial of the book, in book order. */
export function manualSearchEntries(book: Pick<ManualBook, 'chapters'>): ManualSearchEntry[] {
  return book.chapters.flatMap((chapter) =>
    chapter.sections.flatMap((section) =>
      section.tutorials.map((tutorial) => ({
        href: manualHref(chapter.id, section.id, tutorial.id),
        title: tutorial.title,
        trail: `${chapter.title} › ${section.title}`,
        haystack: [tutorial.title, section.title, chapter.title, plainText(tutorial.body)].join(' ').toLowerCase(),
      })),
    ),
  );
}

/** At most this many results: past it, a longer word is the better next step. */
const MAX_RESULTS = 20;

/**
 * The entries holding EVERY word of the query, title matches first, then book
 * order. Every word, not any: "add employee" should not list each tutorial
 * that says "add".
 */
export function searchManual(entries: readonly ManualSearchEntry[], query: string): ManualSearchEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const hits = entries.filter((entry) => words.every((word) => entry.haystack.includes(word)));
  const inTitle = (entry: ManualSearchEntry): boolean =>
    words.every((word) => entry.title.toLowerCase().includes(word));
  return [...hits.filter(inTitle), ...hits.filter((entry) => !inTitle(entry))].slice(0, MAX_RESULTS);
}

/** Markdown with its marks taken out, near enough for matching words. */
function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>|]/g, ' ');
}
