import { manualHref } from '@kwtech/module-kit';
import type { Metadata } from 'next';
import { ManualFrame } from '@/components/manual/manual-frame';
import { ManualPdfLink } from '@/components/manual/manual-pdf-link';
import { ManualSearch } from '@/components/manual/manual-search';
import { manualSearchEntries } from '@/components/manual/manual-search-rules';
import { appBrand } from '@/config/env';
import { MANUAL } from '@/manual';

/**
 * The user manual's first page (#302, #307): the contents, laid out like a
 * book, and a search box.
 *
 * PUBLIC, like `/install`: nothing here reads a session, and the proxy only
 * renews sessions, it guards nothing. Somebody who has not been sent an
 * account yet can read how to use one.
 *
 * ⚠ `force-dynamic`, as `/install`: prerendered, APP_NAME would be baked in
 * at build.
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return { title: `User manual · ${appBrand().name}` };
}

export default function ManualPage() {
  const { name } = appBrand();
  return (
    <ManualFrame book={MANUAL} appName={name}>
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">User manual</h1>
          <p className="text-muted-foreground">
            How to use {name}, step by step. Part 1 is what everybody meets; Part 2 has a chapter for each app in a
            workspace. Every chapter is here, including apps your role or your organization’s plan does not include yet.
          </p>
          <ManualPdfLink label="Download PDF" />
        </div>
        <ManualSearch entries={manualSearchEntries(MANUAL)} />
        <section aria-labelledby="contents-heading" className="space-y-6">
          <h2 id="contents-heading" className="text-xl font-semibold tracking-tight">
            Contents
          </h2>
          {MANUAL.parts.map((part, index) => (
            <div key={part.part} className="space-y-3">
              <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Part {index + 1} · {part.title}
              </h3>
              {part.chapters.length === 0 ? (
                <p className="text-sm text-muted-foreground">These chapters are being written.</p>
              ) : (
                <ol className="space-y-3">
                  {part.chapters.map((chapter) => (
                    <li key={chapter.id} className="rounded-lg border border-border p-4">
                      <a href={manualHref(chapter.id)} className="text-lg font-semibold hover:underline">
                        {chapter.title}
                      </a>
                      <p className="mt-1 text-sm text-muted-foreground">{chapter.summary}</p>
                      <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                        {chapter.sections.map((section) => (
                          <li key={section.id}>
                            <a href={manualHref(chapter.id, section.id)} className="text-primary hover:underline">
                              {section.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </section>
      </div>
    </ManualFrame>
  );
}
