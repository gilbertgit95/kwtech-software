import { type ManualBook, manualHref } from '@kwtech/module-kit';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/brand-logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';

/**
 * The manual's own frame (#307): a header, the contents down the side, the
 * page in the middle.
 *
 * Not `AppShell`: the manual is PUBLIC and is read before an account exists,
 * so it needs nothing the signed-in shell loads (the session, the grants, the
 * drawer). Not `BareShell` either, which centres one card: a book needs its
 * contents beside it.
 */
export function ManualFrame({
  book,
  appName,
  current,
  children,
}: {
  book: ManualBook;
  appName: string;
  /** Where the reader is, to mark it in the contents. */
  current?: { chapter: string; section?: string };
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <a
            href="/manual"
            className="flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo className="h-7" />
            <span className="truncate text-sm font-semibold tracking-tight">
              {appName} <span className="font-normal text-muted-foreground">· User manual</span>
            </span>
          </a>
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl gap-8 px-4 py-6">
        <nav aria-label="Contents" className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pr-2 text-sm">
            <ManualContentsList book={book} current={current} />
          </div>
        </nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

/** Parts, chapters and the current chapter's sections, as links. */
function ManualContentsList({
  book,
  current,
}: {
  book: ManualBook;
  current: { chapter: string; section?: string } | undefined;
}) {
  return (
    <div className="space-y-5">
      {book.parts.map((part, index) =>
        part.chapters.length === 0 ? null : (
          <div key={part.part}>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Part {index + 1} · {part.title}
            </p>
            <ul className="space-y-0.5">
              {part.chapters.map((chapter) => {
                const open = current?.chapter === chapter.id;
                return (
                  <li key={chapter.id}>
                    <a
                      href={manualHref(chapter.id)}
                      aria-current={open && !current?.section ? 'page' : undefined}
                      className={linkClass(open)}
                    >
                      {chapter.title}
                    </a>
                    {open ? (
                      <ul className="mt-0.5 mb-1 ml-3 space-y-0.5 border-l border-border pl-2">
                        {chapter.sections.map((section) => (
                          <li key={section.id}>
                            <a
                              href={manualHref(chapter.id, section.id)}
                              aria-current={current?.section === section.id ? 'page' : undefined}
                              className={linkClass(current?.section === section.id)}
                            >
                              {section.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ),
      )}
    </div>
  );
}

function linkClass(active: boolean): string {
  return [
    'block rounded-md px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    active ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
  ].join(' ');
}
