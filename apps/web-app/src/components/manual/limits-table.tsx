import { type ManualAccess, type ManualChapter, manualChapterLimits } from '@kwtech/module-kit';

/**
 * "How many" for a chapter (#309): the caps of the modules it explains, per
 * plan or per role, generated from the API's answer like the notes. Nothing
 * when the chapter's modules have none, or the answer could not be loaded.
 */
export function LimitsTable({ chapter, access }: { chapter: ManualChapter; access: ManualAccess | null }) {
  const keys = chapter.sections.flatMap((section) => section.tutorials.flatMap((tutorial) => tutorial.features));
  const tables = manualChapterLimits(keys, access);
  if (tables.length === 0) return null;
  return (
    <section aria-labelledby={`${chapter.id}-limits`} className="mp-limits mt-10 space-y-4">
      <h2 id={`${chapter.id}-limits`} className="text-xl font-semibold tracking-tight">
        How many
      </h2>
      <p className="text-sm text-muted-foreground">
        The most each plan or role allows. Reached a limit? Your organization’s owner can change plan on the Billing
        page.
      </p>
      {tables.map((table) => (
        <div key={table.label} className="rounded-lg border border-border p-3">
          <p className="font-medium">{table.label}</p>
          <p className="text-sm text-muted-foreground">{table.description}</p>
          <table className="mt-2 w-full max-w-sm text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-1 pr-4 font-medium">{table.by}</th>
                <th className="py-1 font-medium">Up to</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.holder} className="border-b border-border/60">
                  <td className="py-1 pr-4">{row.holder}</td>
                  <td className="py-1 tabular-nums">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
