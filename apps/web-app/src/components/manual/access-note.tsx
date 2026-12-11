import { type ManualAccess, manualAccessNote } from '@kwtech/module-kit';
import { KeyRound } from 'lucide-react';

/**
 * "Who can use it", under a tutorial (#309): generated from the built-in roles
 * and plans, never typed, so it says what the app actually grants by default.
 * Nothing for a tutorial that names no key. A server component.
 */
export function AccessNote({ features, access }: { features: readonly string[]; access: ManualAccess | null }) {
  const note = manualAccessNote(features, access);
  if (note.kind === 'none') return null;
  return (
    <aside
      aria-label="Who can use it"
      className="mp-access my-4 rounded-lg border border-border bg-muted/40 p-3 text-sm"
    >
      <p className="mb-1.5 flex items-center gap-1.5 font-medium">
        <KeyRound aria-hidden className="size-4 text-muted-foreground" />
        Who can use it
      </p>
      {note.kind === 'unknown' ? (
        <p className="text-muted-foreground">
          The details could not be loaded just now. If you cannot do this, ask your workspace admin or your
          organization’s owner.
        </p>
      ) : (
        <ul className="space-y-2">
          {note.items.map((item) => (
            <li key={item.label}>
              {note.items.length > 1 ? <p className="font-medium">{item.label}</p> : null}
              <p>{item.who}</p>
              {item.plans ? <p className="text-muted-foreground">{item.plans}</p> : null}
              <p className="text-muted-foreground">{item.next}</p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
