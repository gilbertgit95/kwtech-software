import { type ManualAccess, type ManualBook, type ManualChapter, manualTutorialBody } from '@kwtech/module-kit';
import { AccessNote } from '@/components/manual/access-note';
import { LimitsTable } from '@/components/manual/limits-table';
import { ManualMarkdown } from '@/components/manual/manual-markdown';

/**
 * The manual laid out for paper (#308), before Paged.js cuts it into pages:
 * a cover, the contents (page numbers filled in by the print stylesheet),
 * then each chapter with its sections and tutorials, in book order.
 *
 * A SERVER component, as the screen pages are: the Markdown is rendered here
 * and the browser only paginates the HTML it receives.
 *
 * Anchors are `<chapter>--<section>`, unique across the whole book, because
 * every chapter is on one page here, unlike on screen.
 */
export function ManualPrintBook({
  book,
  appName,
  only,
  access,
}: {
  book: ManualBook;
  appName: string;
  /** The "who can use it" answer, or null when the API could not be reached (#309). */
  access: ManualAccess | null;
  /** One chapter instead of the whole book. */
  only?: ManualChapter;
}) {
  const chapters = only ? [only] : book.chapters;
  return (
    <div className="mp-book text-[10.5pt] leading-normal">
      <section className="mp-cover">
        <p className="mp-brand mp-muted text-sm font-medium uppercase tracking-widest">{appName}</p>
        <h1 className="mt-3 text-5xl font-semibold tracking-tight">{only ? only.title : 'User manual'}</h1>
        <p className="mp-muted mt-4 max-w-md text-lg">
          {only ? `A chapter of the ${appName} user manual.` : `How to use ${appName}, step by step.`}
        </p>
      </section>

      <nav className="mp-contents" aria-label="Contents">
        <h2 className="mb-6 text-3xl font-semibold tracking-tight">Contents</h2>
        {book.parts.map((part, index) => {
          const inPart = part.chapters.filter((chapter) => chapters.includes(chapter));
          if (inPart.length === 0) return null;
          return (
            <div key={part.part} className="mb-6">
              {only ? null : (
                <p className="mp-muted mb-2 text-xs font-medium uppercase tracking-wide">
                  Part {index + 1} · {part.title}
                </p>
              )}
              <ol className="space-y-3">
                {inPart.map((chapter) => (
                  <li key={chapter.id}>
                    <a className="mp-toc-link block font-semibold" href={`#${chapter.id}`}>
                      {chapter.title}
                    </a>
                    <ol className="mt-1 space-y-0.5 pl-5 text-sm">
                      {chapter.sections.map((section) => (
                        <li key={section.id}>
                          <a className="mp-toc-link block" href={`#${anchor(chapter.id, section.id)}`}>
                            {section.title}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </nav>

      {chapters.map((chapter) => (
        <article key={chapter.id} id={chapter.id} className="mp-chapter">
          <h1 className="mp-chapter-title text-4xl font-semibold tracking-tight">{chapter.title}</h1>
          <p className="mp-muted mt-2 mb-8 text-base">{chapter.summary}</p>
          {chapter.sections.map((section) => (
            <section key={section.id} id={anchor(chapter.id, section.id)} className="mp-section mt-8">
              <h2 className="text-2xl font-semibold tracking-tight">{section.title}</h2>
              <p className="mp-muted mt-1">{section.summary}</p>
              {section.tutorials.map((tutorial) => (
                <div key={tutorial.id} className="mp-tutorial mt-6">
                  <h3 className="text-lg font-semibold">{tutorial.title}</h3>
                  <AccessNote features={tutorial.features} access={access} />
                  <ManualMarkdown body={manualTutorialBody(chapter.id, section.id, tutorial)} />
                </div>
              ))}
            </section>
          ))}
          <LimitsTable chapter={chapter} access={access} />
        </article>
      ))}
    </div>
  );
}

function anchor(chapter: string, section: string): string {
  return `${chapter}--${section}`;
}
