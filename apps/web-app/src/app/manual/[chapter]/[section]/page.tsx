import { manualHref, manualTutorialBody } from '@kwtech/module-kit';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AccessNote } from '@/components/manual/access-note';
import { ManualFrame } from '@/components/manual/manual-frame';
import { ManualMarkdown } from '@/components/manual/manual-markdown';
import { appBrand } from '@/config/env';
import { getManualAccess } from '@/lib/manual-access';
import { MANUAL } from '@/manual';

/**
 * One section (#307): every tutorial in it, each under its own anchor, so a
 * link can point at one task: `/manual/<chapter>/<section>#<tutorial>`.
 * Public, like the contents.
 */
export const dynamic = 'force-dynamic';

type Params = Promise<{ chapter: string; section: string }>;

function find(chapterId: string, sectionId: string) {
  const chapter = MANUAL.chapters.find((entry) => entry.id === chapterId);
  const section = chapter?.sections.find((entry) => entry.id === sectionId);
  return chapter && section ? { chapter, section } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { chapter, section } = await params;
  const found = find(chapter, section);
  const title = found ? `${found.section.title} · ${found.chapter.title}` : 'User manual';
  return { title: `${title} · ${appBrand().name}` };
}

export default async function ManualSectionPage({ params }: { params: Params }) {
  const ids = await params;
  const found = find(ids.chapter, ids.section);
  if (!found) notFound();
  const { chapter, section } = found;
  const access = await getManualAccess();

  // The sections either side across the whole book, so a reader can go through it in order.
  const all = MANUAL.chapters.flatMap((c) => c.sections.map((s) => ({ chapter: c, section: s })));
  const at = all.findIndex((entry) => entry.chapter.id === chapter.id && entry.section.id === section.id);
  const previous = all[at - 1];
  const next = all[at + 1];

  return (
    <ManualFrame book={MANUAL} appName={appBrand().name} current={{ chapter: chapter.id, section: section.id }}>
      <article className="mx-auto max-w-3xl">
        <div className="space-y-2">
          <a href={manualHref(chapter.id)} className="text-sm text-muted-foreground hover:underline">
            ← {chapter.title}
          </a>
          <h1 className="text-3xl font-semibold tracking-tight">{section.title}</h1>
          <p className="text-muted-foreground">{section.summary}</p>
        </div>
        {section.tutorials.length > 1 ? (
          <nav aria-label="On this page" className="mt-6 rounded-lg border border-border p-4 text-sm">
            <p className="mb-2 font-medium">On this page</p>
            <ul className="space-y-1">
              {section.tutorials.map((tutorial) => (
                <li key={tutorial.id}>
                  <a href={`#${tutorial.id}`} className="text-primary hover:underline">
                    {tutorial.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {section.tutorials.map((tutorial) => (
          <section
            key={tutorial.id}
            id={tutorial.id}
            aria-labelledby={`${tutorial.id}-heading`}
            className="mt-10 scroll-mt-20"
          >
            <h2 id={`${tutorial.id}-heading`} className="text-2xl font-semibold tracking-tight">
              <a href={`#${tutorial.id}`} className="hover:underline">
                {tutorial.title}
              </a>
            </h2>
            <AccessNote features={tutorial.features} access={access} />
            <ManualMarkdown body={manualTutorialBody(chapter.id, section.id, tutorial)} />
          </section>
        ))}
        <nav
          aria-label="Previous and next"
          className="mt-12 flex justify-between gap-4 border-t border-border pt-4 text-sm"
        >
          {previous ? (
            <a href={manualHref(previous.chapter.id, previous.section.id)} className="text-primary hover:underline">
              ← {previous.section.title}
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a href={manualHref(next.chapter.id, next.section.id)} className="text-right text-primary hover:underline">
              {next.section.title} →
            </a>
          ) : null}
        </nav>
      </article>
    </ManualFrame>
  );
}
