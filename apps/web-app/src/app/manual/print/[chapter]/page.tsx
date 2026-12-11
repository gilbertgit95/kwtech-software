import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ManualPaged } from '@/components/manual/manual-paged';
import { ManualPrintBook } from '@/components/manual/manual-print-book';
import { appBrand } from '@/config/env';
import { MANUAL } from '@/manual';

/** One chapter of the manual on A4, for "Save as PDF" (#308). Public, like the manual. */
export const dynamic = 'force-dynamic';

type Params = Promise<{ chapter: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { chapter: id } = await params;
  const chapter = MANUAL.chapters.find((entry) => entry.id === id);
  // The title is the PDF's default file name in the print dialog.
  return { title: `${appBrand().name} user manual - ${chapter?.title ?? 'chapter'}` };
}

export default async function ManualChapterPrintPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { chapter: id } = await params;
  const chapter = MANUAL.chapters.find((entry) => entry.id === id);
  if (!chapter) notFound();
  const { print } = await searchParams;
  return (
    <ManualPaged autoPrint={print !== '0'}>
      <ManualPrintBook book={MANUAL} appName={appBrand().name} only={chapter} />
    </ManualPaged>
  );
}
