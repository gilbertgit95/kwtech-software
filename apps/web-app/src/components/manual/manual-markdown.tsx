import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * A tutorial's text, rendered (#307). A SERVER component: the parser stays on
 * the server and the reader's browser gets HTML.
 *
 * The text is ours, written in the repository and reviewed like code, so
 * unlike a shared note (module-note) images are real images: they are the
 * manual's screenshots. Raw HTML is still skipped: the manual is Markdown,
 * and HTML in it would be a second way to write a page that the print
 * stylesheet and the checks know nothing about.
 *
 * Headings step down two levels: the section is the page's `h1` and each
 * tutorial its `h2`, so a `#` written in a tutorial is an `h3`.
 */
const COMPONENTS: Components = {
  p: ({ children }) => <p className="my-3 leading-7">{children}</p>,
  h1: ({ children }) => <h3 className="mt-6 mb-2 text-lg font-semibold">{children}</h3>,
  h2: ({ children }) => <h4 className="mt-5 mb-2 font-semibold">{children}</h4>,
  h3: ({ children }) => <h5 className="mt-4 mb-1 font-semibold">{children}</h5>,
  h4: ({ children }) => <h6 className="mt-4 mb-1 font-semibold">{children}</h6>,
  ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-6 leading-7">{children}</ul>,
  ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-6 leading-7">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="my-4 rounded-r-md border-l-4 border-primary/60 bg-muted/50 px-4 py-1 text-muted-foreground">
      {children}
    </blockquote>
  ),
  code: ({ children }) => <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.9em]">{children}</code>,
  pre: ({ children }) => <pre className="my-4 overflow-x-auto rounded-md bg-muted p-3 text-sm">{children}</pre>,
  hr: () => <hr className="my-6 border-border" />,
  a: ({ href, children }) => {
    // Within the manual: the same tab. Anywhere else: a new one, so the manual stays open.
    const inside = typeof href === 'string' && (href.startsWith('/manual') || href.startsWith('#'));
    return (
      <a
        href={href}
        {...(inside ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
        className="text-primary underline underline-offset-2 hover:no-underline"
      >
        {children}
      </a>
    );
  },
  img: ({ src, alt }) =>
    typeof src === 'string' && src ? (
      // biome-ignore lint/performance/noImgElement: the manual's screenshots are plain files, printed as they are; next/image's resizing would blur them on paper.
      <img src={src} alt={alt ?? ''} loading="lazy" className="my-4 w-full rounded-md border border-border" />
    ) : null,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-border px-2 py-1.5 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b border-border/60 px-2 py-1.5">{children}</td>,
};

export function ManualMarkdown({ body }: { body: string }) {
  return (
    <div className="wrap-break-word text-[0.9375rem] text-foreground">
      <Markdown remarkPlugins={[remarkGfm]} skipHtml components={COMPONENTS}>
        {body}
      </Markdown>
    </div>
  );
}
