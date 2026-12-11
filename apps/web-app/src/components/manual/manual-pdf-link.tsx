import { manualPrintHref } from '@kwtech/module-kit';
import { FileDown } from 'lucide-react';

/**
 * "Download PDF" (#308): opens the printable manual, or one chapter of it, in
 * a new tab, where the print dialog's "Save as PDF" makes the file. A new tab
 * so the page being read stays where it was.
 */
export function ManualPdfLink({ chapter, label }: { chapter?: string; label: string }) {
  return (
    <a
      href={manualPrintHref(chapter)}
      target="_blank"
      rel="noopener"
      className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <FileDown aria-hidden className="size-4" />
      {label}
    </a>
  );
}
