'use client';

import { Printer } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { MANUAL_PREVIEW_CSS, MANUAL_PRINT_CSS } from '@/components/manual/manual-print-css';

type Stage = { kind: 'laying_out' } | { kind: 'ready'; pages: number } | { kind: 'failed' };

/**
 * Cuts the printable manual into A4 pages with Paged.js, then opens the
 * browser's print dialog, where "Save as PDF" makes the file (#308).
 *
 * Why the browser and not the server: a PDF made on the server needs a
 * headless browser in every install and in CI. Every reader already has one.
 * Paged.js is what a plain print stylesheet cannot do: the contents' page
 * numbers, and the chapter's name at the head of each page.
 *
 * The source is rendered hidden, laid out into a new element, and left in
 * place (hidden) so a second lay-out is never needed. Loaded lazily: only this
 * page pays for Paged.js.
 */
export function ManualPaged({ children, autoPrint }: { children: ReactNode; autoPrint: boolean }) {
  const source = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'laying_out' });

  useEffect(() => {
    let cancelled = false;
    async function layOut() {
      const from = source.current;
      const into = target.current;
      if (!from || !into) return;
      try {
        // Web fonts first: laid out in a fallback face, the pages would break in the wrong places.
        await document.fonts.ready;
        const { Previewer } = await import('pagedjs');
        if (cancelled) return;
        // The CHILDREN, not the hidden wrapper: a copy of the wrapper would carry `hidden` onto every page.
        const content = document.createDocumentFragment();
        for (const child of from.childNodes) content.append(child.cloneNode(true));
        const flow = await new Previewer().preview(content, [{ [window.location.href]: MANUAL_PRINT_CSS }], into);
        if (cancelled) return;
        setStage({ kind: 'ready', pages: flow.total });
        if (autoPrint) window.print();
      } catch (error) {
        console.error('The manual could not be laid out for printing.', error);
        if (!cancelled) setStage({ kind: 'failed' });
      }
    }
    void layOut();
    return () => {
      cancelled = true;
    };
  }, [autoPrint]);

  return (
    <div className="mp-desk">
      <style>{MANUAL_PREVIEW_CSS}</style>
      <div className="mp-toolbar fixed inset-x-0 top-0 z-50 flex h-14 items-center justify-between gap-3 border-b border-border bg-background px-4">
        <p role="status" className="text-sm text-muted-foreground">
          {stage.kind === 'laying_out'
            ? 'Laying out the pages…'
            : stage.kind === 'ready'
              ? `${stage.pages} pages, A4. In the print window, choose “Save as PDF” as the printer.`
              : 'The pages could not be laid out. Reload to try again, or print this page as it is.'}
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={stage.kind === 'laying_out'}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <Printer aria-hidden className="size-4" />
          Save as PDF
        </button>
      </div>
      {/* The source stays hidden once laid out; shown only if Paged.js fails, so printing still works. */}
      <div ref={source} hidden={stage.kind !== 'failed'} className="mx-auto max-w-3xl px-4">
        {children}
      </div>
      <div ref={target} />
    </div>
  );
}
