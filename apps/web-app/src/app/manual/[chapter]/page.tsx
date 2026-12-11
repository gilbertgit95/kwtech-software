import { manualHref } from '@kwtech/module-kit';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LimitsTable } from '@/components/manual/limits-table';
import { ManualFrame } from '@/components/manual/manual-frame';
import { ManualPdfLink } from '@/components/manual/manual-pdf-link';
import { appBrand } from '@/config/env';
import { getManualAccess } from '@/lib/manual-access';
import { MANUAL } from '@/manual';

/** One chapter (#307): its sections and the tutorials in each. Public, like the contents. */
export const dynamic = 'force-dynamic';

type Params = Promise<{ chapter: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { chapter: id } = await params;
  const chapter = MANUAL.chapters.find((entry) => entry.id === id);
  return { title: `${chapter?.title ?? 'User manual'} · ${appBrand().name}` };
}

export default async function ManualChapterPage({ params }: { params: Params }) {
  const { chapter: id } = await params;
  const chapter = MANUAL.chapters.find((entry) => entry.id === id);
  if (!chapter) notFound();
  const access = await getManualAccess();
  return (
    <ManualFrame book={MANUAL} appName={appBrand().name} current={{ chapter: chapter.id }}>
      <article className="mx-auto max-w-3xl space-y-6">
        <div className="space-y-2">
          <a href="/manual" className="text-sm text-muted-foreground hover:underline">
            ← Contents
          </a>
          <h1 className="text-3xl font-semibold tracking-tight">{chapter.title}</h1>
          <p className="text-muted-foreground">{chapter.summary}</p>
          <ManualPdfLink chapter={chapter.id} label="Download this chapter as PDF" />
        </div>
        <ol className="space-y-3">
          {chapter.sections.map((section) => (
            <li key={section.id} className="rounded-lg border border-border p-4">
              <a href={manualHref(chapter.id, section.id)} className="text-lg font-semibold hover:underline">
                {section.title}
              </a>
              <p className="mt-1 text-sm text-muted-foreground">{section.summary}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {section.tutorials.map((tutorial) => (
                  <li key={tutorial.id}>
                    <a href={manualHref(chapter.id, section.id, tutorial.id)} className="text-primary hover:underline">
                      {tutorial.title}
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <LimitsTable chapter={chapter} access={access} />
      </article>
    </ManualFrame>
  );
}
