import type { Metadata } from 'next';
import { ManualPaged } from '@/components/manual/manual-paged';
import { ManualPrintBook } from '@/components/manual/manual-print-book';
import { appBrand } from '@/config/env';
import { getManualAccess } from '@/lib/manual-access';
import { MANUAL } from '@/manual';

/**
 * The whole manual on A4, laid out by Paged.js, opening the print dialog
 * where "Save as PDF" makes the file (#308). Public, like the manual.
 * `?print=0` lays it out without opening the dialog (the checks use it).
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  // The title is the PDF's default file name in the print dialog.
  return { title: `${appBrand().name} user manual` };
}

export default async function ManualPrintPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ print }, access] = await Promise.all([searchParams, getManualAccess()]);
  return (
    <ManualPaged autoPrint={print !== '0'}>
      <ManualPrintBook book={MANUAL} appName={appBrand().name} access={access} />
    </ManualPaged>
  );
}
