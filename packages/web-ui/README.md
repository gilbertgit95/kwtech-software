# @kwtech/web-ui

Shared React components, the swappable Tailwind themes and the AG Grid wrapper
for the web apps.

Today its real content is the **theme system**: five palettes that an app picks
between with one import, all of which handle light and dark.

## Choosing a theme

Each palette is scoped to its own `[data-palette="…"]`, so they coexist. Pick
the model that fits the app:

**Fixed at build time** — one palette, smallest CSS:

```css
@import "tailwindcss";
@import "@kwtech/web-ui/themes/ocean.css";
```
```tsx
<html data-palette="ocean">
```

**Chosen by the viewer** — every palette, switchable at runtime:

```css
@import "tailwindcss";
@import "@kwtech/web-ui/themes/all.css";
```
```tsx
// Server renders the fallback; a pre-paint inline script applies the stored
// choice from localStorage, next to the light/dark mode.
<html data-palette={DEFAULT_PALETTE}>
```

Switching is then one attribute — `document.documentElement.dataset.palette` —
with no reload and no React re-render, because every palette is already in the
stylesheet.

**Nothing applies without the attribute**, deliberately: a palette that fell
back to a default when it was missing would hide the wiring mistake rather than
show it. Validate the value before it reaches the DOM (`isPalette`) — it becomes
an attribute selector, and an unknown one matches no rules at all.

`apps/web-app` runs the second model; see its `globals.css`,
`layout.tsx` and `components/layout/theme-toggle.tsx`.

| Theme | Primary (approx.) | Character |
|---|---|---|
| `neutral` | `#171717` | Grayscale. Nothing competes with content — right for dense internal tools and table-heavy screens. **The default.** |
| `crimson` | `#a31b45` | Deep red. See the note below — this is the one palette that needed care. |
| `rose` | `#ab3276` | Warm pink rather than magenta. |
| `ember` | `#a34d00` | Warm amber through terracotta. Warm hues advance, so this reads closer and softer. |
| `clay` | `#6f4829` | Muted brown — Ember's hue at three-quarters chroma, which is what turns amber into earth. |
| `gold` | `#7f6600` | Yellow. Darker than you expect; see below. |
| `forest` | `#0d7648` | Green. Chroma dialled down — the eye is most sensitive here and equal numbers would shout. |
| `teal` | `#017272` | Blue-green. The calmest of the set. |
| `ocean` | `#006bb9` | Cool blue. Calm and institutional; where most admin software lands. |
| `violet` | `#764ab2` | Purple. Carries the most chroma without looking garish, because the eye is least sensitive at this hue. |

Listed around the colour wheel, which is also the order `PALETTES` exports them
in — a picker that maps over it reads as a spectrum rather than a word list.

**Two of these fought their constraints, and the resolutions are load-bearing:**

- **Crimson** is the only palette whose primary sits in the same family as
  `--destructive`. Two red buttons that are each perfectly legible can still be
  the same red to the person deciding which to click, and a contrast ratio
  cannot see that — it only compares a colour to its own text. So crimson's
  dark-mode primary is *deeper* than the danger red rather than lighter, and
  carries light text. The separation is enforced by the checker, not by memory.
- **Gold** is the hardest hue for an action colour: at the lightness where
  yellow looks yellow, white text on it fails contrast. Its primary is therefore
  closer to olive than to lemon. A readable button beats a bright one.

Swatches are indicative: these are oklch, and a browser's conversion can land a
step either side of the number above. The oklch value in the theme file is the
truth.

`PALETTES` is exported from the package root, so a picker is generated rather
than transcribed — a hard-coded list drifts the moment a theme is added, and
silently: the new palette simply never appears in the menu.

## Adding a palette picker to an app

Everything below is what `apps/web-app` does; copy it. The package ships the
**behaviour** — applying, validating, persisting, and the pre-paint script — and
leaves the **presentation** to you, so it stays dependency-free and your menu
looks like the rest of your app.

**1. Import every palette.**

```css
/* globals.css */
@import "tailwindcss";
@import "@kwtech/web-ui/themes/all.css";
```

**2. Render a fallback on the server, and apply the stored choice before paint.**

Both lines are load-bearing. Nothing in these stylesheets applies without the
attribute, so the fallback is what a visitor with JavaScript disabled keeps —
without it they get a blank design, not a default one. And the script must be
**inline and undeferred**, because an external or `defer`red script runs after
the browser has already painted.

```tsx
// app/layout.tsx  (a Server Component — this imports no browser code)
import { DEFAULT_PALETTE, palettePreloadScript } from '@kwtech/web-ui';

const PALETTE_SCRIPT = palettePreloadScript();

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the script below writes to <html> before React
    // hydrates, so server and client markup genuinely differ by that attribute.
    <html lang="en" data-palette={DEFAULT_PALETTE} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: PALETTE_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
```

The script contains no interpolated input — every value is a build-time constant
from this package — so `dangerouslySetInnerHTML` is safe here.

**3. Drop in the control.**

```tsx
'use client';
import { type ThemeMode, ThemeSwitcher } from '@kwtech/web-ui/react';
import { useTheme } from 'next-themes';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  return <ThemeSwitcher mode={theme as ThemeMode | undefined} onModeChange={setTheme} className={className} />;
}
```

That is the whole integration. `ThemeSwitcher` renders both groups — colour
scheme above a rule, Light/Dark/System below — and owns the palette outright:
selecting one applies and persists it with no wiring from you.

**Why the mode is a prop and the palette is not.** The palette is this package's
concern — it defines the palettes, so it owns applying and persisting one. The
mode is not. Depending on `next-themes` here would make it a hard requirement of
this package for every consumer, including a plain React app and the planned
mobile-ui, to solve a problem this package did not define. So the mode arrives
as a prop and goes back as a callback; wire whatever you already use.

Pass `mode` as `undefined` until you know it. A control that checks "Light"
before the real value is read shows a checkmark that may be wrong, and the
correction reads as a flicker.

**Building your own instead** — map over `PALETTES` and call `applyPalette(id)`.
Give each swatch `data-palette={id}` so it previews with the real tokens rather
than a hard-coded colour.

### A screen that keeps its own palette

Pass `palette` and `onPaletteChange` to make the palette controlled, the same
way `mode` always is. The switcher then applies and saves nothing; the caller
does. This is for a surface whose look belongs to it rather than to the app —
`module-queuing-window`'s public TV board keeps its theme under its own
localStorage key, so choosing Ocean on a waiting-room TV does not repaint the
app for the next person who signs in on that browser.

### The API

| Export | What it does |
|---|---|
| `PALETTES` | the palettes as data — build the picker from this, never a hard-coded list |
| `DEFAULT_PALETTE` | what the server renders and what a no-JS visitor keeps |
| `applyPalette(id)` | switch now and remember; `false` if `id` is unknown |
| `readStoredPalette()` | the stored choice, validated; `null` if absent or unreadable |
| `palettePreloadScript()` | the inline pre-paint script, as a string |
| `PALETTE_STORAGE_KEY` | `kwtech_palette` — for anything that needs the raw key |
| `PALETTE_ATTRIBUTE` | `data-palette` — the attribute the stylesheets key off |
| `isPalette(value)` | validate a value before it reaches the DOM |

Every one is safe to import from a Server Component: nothing runs at module
scope, and the browser functions guard on `document` themselves.

### Two entrypoints, two dependency budgets

| Import | Contains | Needs |
|---|---|---|
| `@kwtech/web-ui` | palettes, runtime, `cn`-free helpers | **nothing** |
| `@kwtech/web-ui/react` | `ThemeSwitcher`, `DropdownMenu`, `cn` | Radix, lucide, clsx, tailwind-merge — all OPTIONAL peers |

The split is why an app that only wants the themes, a build script, or a test
can import the root freely: it has **zero runtime dependencies** and nothing
runs at module scope. An app that never imports `/react` never installs the
peers.

`next-themes` is deliberately absent from both. See step 3.

## Palette and mode are two questions, not one

Every palette has both a light and a dark form, so choosing Ocean says nothing
about which of the two you are looking at. A UI offering them should keep them
apart — the app's control puts colour scheme above a rule and Light/Dark/System
below it, because a flat list would make "Ocean" and "Dark" read as competing
options rather than as one answer each to two different questions.

Both persist in **localStorage** — next-themes owns the mode and has no cookie
option, so the palette follows it there and the theme configuration is one
mechanism rather than two.

That has a consequence worth stating plainly: **localStorage is unreadable on
the server**, and nothing in these stylesheets applies without `data-palette`.
So an app must do both of these, or the first paint is an unstyled page:

1. render `DEFAULT_PALETTE` server-side, which is also what a visitor with
   JavaScript disabled keeps;
2. override it from storage in an **inline** script before first paint — an
   external or deferred one runs after the browser has already painted.

Name the mode's entry with `storageKey` on `ThemeProvider`. Left unset it
defaults to a bare `theme`, which two apps on one machine will share.

## Dark mode is not a separate choice

Every theme ships its own `.dark` block. Toggling is `next-themes` with
`attribute="class"`, and the palette follows:

```tsx
<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
```

`attribute="class"` is load-bearing: the themes declare
`@custom-variant dark (&:where(.dark, .dark *))`, so the whole palette swaps on
a `.dark` class and nothing else. Switching to next-themes' default
`data-theme` attribute leaves every `dark:` utility dead with no error.

The dark block is a **re-decision, not a filter**. `--primary` is lighter and
less saturated there, and `--destructive-foreground` flips from light to dark,
because the same colour on a dark ground reads muddy or loses contrast. An
algorithmic inversion gets both wrong.

## Text size and spacing

A person can make the app larger or smaller (issue #20), like a phone's
Settings → Display → Font size. Two settings, each an attribute on `<html>`:

| | Steps | What it sets |
|---|---|---|
| `data-text-size` | `small` `normal` `large` `larger` `largest` | the root font size: 87.5% to 150% |
| `data-spacing` | `compact` `comfortable` `roomy` | Tailwind's `--spacing` unit |

No attribute is the default (Normal, Comfortable). The rules are at the end of
`base.css`, outside any layer, because Tailwind declares `--spacing` in its
theme layer and a layered override would lose to it silently.

- **It works because everything is `rem` or `--spacing`.** Text size moves the
  root, so text, spacing, control heights and container-query breakpoints all
  follow; a sub-app stacks sooner on a larger page, which is right. Spacing
  moves padding, gaps and heights around text of the same size.
- **So write sizes in `rem` or the spacing scale, never `px`.** A
  `text-[11px]` is a label that stays small for somebody who asked for large.
  Use `text-[0.6875rem]`, or `left-3.75` rather than `left-[15px]`. The one
  exception is a layout drawn in pixels on purpose (print studio's rulers),
  which says why where it is done.
- **Print is never scaled.** Receipts and studio pages are separate documents
  with physical sizes.

`src/display.ts` owns the steps and the browser half:

```ts
import { applyDisplay, displayApplyScript, displayPreloadScript, TEXT_SIZES, SPACINGS } from '@kwtech/web-ui';
```

- `displayPreloadScript()` goes in the root layout beside the palette's: this
  browser's last sizes, before the first paint, on every page.
- `displayApplyScript(display)` is rendered by the app's signed-in shell with
  the ACCOUNT's sizes (`myDisplay`, module-auth), so on a shared computer the
  person signed in gets theirs. It checks the values against the steps; nothing
  from the API is written into the script as given.
- `applyDisplay(display)` changes them now, with no reload: the Display page
  calls it as a person chooses.

`module-auth` stores the choice and copies the step lists
(`AUTH_TEXT_SIZES`, `AUTH_SPACINGS`); `apps/web-app/src/lib/display.ts` fails
the compile if the two disagree.

## Using the tokens

Write utilities, never raw colours:

```tsx
<div className="bg-card text-card-foreground border-border rounded-md" />
```

| Token | For |
|---|---|
| `background` / `foreground` | the page |
| `card` / `card-foreground` | raised surfaces |
| `popover` / `popover-foreground` | menus, dialogs |
| `primary` / `primary-foreground` | the main action |
| `secondary` / `secondary-foreground` | the lesser action |
| `muted` / `muted-foreground` | quiet surfaces and secondary text |
| `accent` / `accent-foreground` | hover and selected states |
| `destructive` / `destructive-foreground` | danger |
| `border`, `input`, `ring` | edges and focus |

A component written against these works under every theme, which is what makes
switching safe. **A hard-coded `bg-slate-100` is what breaks it** — it will not
follow the palette and will not follow dark mode.

Red stays red in every theme: danger is not a branding decision, and a
destructive button matching the palette is one nobody notices.

## Contrast is measured, not eyeballed

```
pnpm --filter @kwtech/web-ui check:contrast
```

Every foreground/background pair in both modes against WCAG minimums — 7:1 for
body copy, 4.5:1 for control labels — plus an sRGB gamut budget so a palette
cannot drift into colours a display cannot show, plus a **danger-separation**
check that `--primary` and `--destructive` are far enough apart in oklab to be
told apart. 10 themes, 180 pairs, 20 separation checks.

The separation floor is **calibrated, not invented**: it is what the tightest
palette already shipping measures. It exists because crimson genuinely failed it
at 0.043 — its dark primary and the danger red were the same colour to the eye.

`scripts/check-contrast.mjs` **parses the CSS** rather than importing a shared
table of values. A checker fed from the same constants as the output can only
confirm that a file matches itself; this one reads what the browser reads.

It earns its keep: it caught two failures in the grayscale palette this repo had
already shipped — `muted-foreground` reached only 4.34:1 on `muted` (it cleared
AA against white, which is not the surface it usually sits on), and white
`destructive-foreground` on the dark-mode red was 2.77:1. Both are fixed, and
both were invisible in review.

## Adding a theme

Copy any file in `src/themes/`, change the hue, run the checker. The palettes
share one recipe — identical lightness and chroma per role, differing only in
hue — which is why they have consistent visual weight, and why a new one is a
find-and-replace rather than a design exercise.

Then add it to `exports` in `package.json` if you are outside the
`./themes/*.css` pattern, and to the table above.

## Layout

```
src/base.css            the machinery: dark variant, @theme mapping, base layer
src/themes/*.css        the palettes; each imports base.css itself
src/themes/all.css      every palette, for runtime switching
src/styles.css          alias for the default palette
src/palettes.ts         the list as data
src/palette-runtime.ts  applying and persisting a choice — headless, no deps
src/react/              the components: ThemeSwitcher, DropdownMenu, cn
```

`palette-runtime.ts` is deliberately headless: no JSX, no icon set, no dropdown
library. That is what lets this package own the error-prone half of a palette
picker while keeping **zero runtime dependencies** — and it is why a second app
gets the behaviour for free without inheriting this app's menu.

Each palette's dark rule is a selector LIST — `[data-palette="x"].dark` **and**
`.dark [data-palette="x"]`. The first matches `<html>`, which carries both; the
second matches an element inside a dark page naming a palette it is not in,
which is what makes a swatch preview show the right colours.

The split is why an app cannot end up with utilities that resolve to nothing
(mapping without a palette) or custom properties nothing can reach (palette
without the mapping).

## Scope rule

Anything in this package must be useful to **more than one app**. A component
with exactly one consumer belongs in that app until a second one needs it —
extracting early is how component libraries fill with abstractions nobody
wanted.

The themes qualify by construction. `ThemeSwitcher` and `DropdownMenu` were
moved here as a deliberate exception, because the switcher is the UI of a system
this package already owns — leaving it out meant `web-ui` defined the palettes
while each app separately worked out how to present them.

The app shell — `AppShell`, `Header`, `Sidebar`, `UserMenu` — deliberately stays
in `apps/web-app`. It is layout, not vocabulary, and there is no second app yet
to show which parts are genuinely shared. PLAN §11 Phase 7 (`apps/admin`) is
what should drive that, with evidence rather than anticipation.

## The status bar

`<StatusBar>` renders the application's bottom strip: one line, saying the most
important true thing right now.

```tsx
import { StatusBar } from '@kwtech/web-ui/react';

<StatusBar messages={[{ id: 'conn', level: 'error', text: 'Cannot reach the server.' }]} />;
```

**Presentation only.** It takes a list and renders it — no subscription, no
state but "is the overflow list open" — so it can be driven from a literal array
in a story or a test. The channel that feeds it in the apps is
`@kwtech/module-kit/react`, and **this package deliberately does not import
it**: web-ui is not a module and has no business in the module contract. The two
message types are structurally identical instead, and the app that wires them
together is where a mismatch fails to compile.

It renders `null` when there is nothing to say. A permanent empty strip is a
permanent strip of wasted screen, and worse, it trains the eye to skip the
region — so the day it does say something, nobody looks.

### The four levels are the one palette-independent colour

Every other token here is named by role so a theme can change what a colour *is*
without changing what it *means*. Status colours invert that: "error" already
means something, and it does not mean "whatever hue this app chose". On the
forest palette a palette-derived danger colour would be green — the reader has
to stop and *read* to learn something is broken, at the one moment the colour
was supposed to tell them first.

So `--status-info`, `--status-success`, `--status-warning` and `--status-error`
(each with a `-foreground`) live in `base.css`, defined once for every palette.
Adding an eleventh theme does not mean choosing a red again.

`check:contrast` measures them like everything else, with one difference: the
warning/error separation is measured on the **foregrounds**, not the surfaces.
The surfaces are deliberately near-neutral tints — the point of a strip someone
stares at all day — so two of them are always close in oklab, and holding them
to `MIN_DANGER_SEPARATION` would force exactly the saturated bar this avoids.
What tells a warning from a failure at a glance is the icon and the text.

## The data grid

`<DataGrid>` is the workspace's one AG Grid. **Nothing else imports
`ag-grid-react`** — that is PLAN §8's rule, and the reason is that an Enterprise
upgrade, or a swap to TanStack Table, should be a change to one file rather than
to every screen with a table.

```tsx
import { DataGrid, type DataGridColumn } from '@kwtech/web-ui/react';

const COLUMNS: readonly DataGridColumn<Row>[] = [
  { field: 'name', headerName: 'Name', flex: 2 },
  { field: 'status', headerName: 'Status', minWidth: 120 },
];

<DataGrid rows={rows} columns={COLUMNS} searchPlaceholder="Search…" height={560} />;
```

`DataGridColumn` is re-exported so the rule holds for TYPES too — a page writing
`ColDef` from `ag-grid-community` would satisfy the letter of it while making
the swap just as expensive.

### Theming: CSS variables, not a theme object per mode

The obvious way to follow a light/dark toggle with AG Grid's v33+ Theming API is
to build two theme objects and swap them in React state. This does not do that,
because it would be worse in three ways: the grid would re-render on every theme
change, it would know nothing about the ten palettes (so `data-palette="ocean"`
would leave the grid grey), and the swap would lag the rest of the page by a
frame.

Instead every colour parameter is a `var(--token)` reference into the same token
set every other component uses. AG Grid emits them as CSS custom properties
holding the reference rather than a resolved value:

```
--ag-background-color        -> var(--background)
--ag-accent-color            -> var(--primary)
--ag-header-background-color -> var(--muted)
--ag-row-hover-color         -> var(--accent)
--ag-browser-color-scheme    -> inherit
```

So the browser re-resolves them against whatever `<html>` currently carries —
`data-palette` for the palette, `.dark` for the mode. Changing either repaints
the grid with no React involvement, in the same frame as everything else.

The practical test: switch to Ocean and the grid's header and selection turn
blue, without `data-grid.tsx` knowing Ocean exists.

`browserColorScheme: 'inherit'` is the one non-obvious entry. Native widgets
inside the grid — scrollbars, date pickers, filter inputs — are painted by the
browser and ignore custom properties; `inherit` makes them follow the page's own
`color-scheme`, which next-themes sets alongside the `.dark` class. Without it a
dark grid keeps light scrollbars.

### Pagination

**On by default, at 100 rows**, with a 10 / 50 / 100 size selector. A grid handed
ten thousand rows without it builds ten thousand rows of DOM and the tab stops
responding — and the list that grows past the point of pain always does so in
production, not in the fixture somebody tested with. Defaulting to bounded means
a new grid is safe before anyone has thought about it.

```tsx
<DataGrid rows={rows} columns={COLUMNS} />                     // 100 per page
<DataGrid rows={rows} columns={COLUMNS} pageSize={50} />       // a different default
<DataGrid rows={rows} columns={COLUMNS} pageSize={false} />    // no pager
```

`PAGE_SIZES` and `DEFAULT_PAGE_SIZE` are exported, and match
`@kwtech/module-permissions`' own constants so the interface cannot offer a page
the server would refuse to fill. They are duplicated rather than imported —
web-ui must not depend on a feature module.

Pagination turns itself off with `height="auto"`, since a pager under a grid
that has already rendered everything is a control with nothing to control.

### Editing and selection

```tsx
<DataGrid
  rows={rows}
  columns={[{ field: 'name', editable: true }]}
  onCellEdit={(row) => save(row)}
  onSelectionChange={setSelected}
  getRowId={(row) => row.id}
  onRowActivate={(row) => open(row)}
/>
```

- **`getRowId` matters whenever selection is on.** Without it AG Grid identifies
  rows by index, so sorting or filtering slides the selection onto whatever now
  sits there — and a delete confirmed on three rows removes three different ones.
- **`onRowActivate` is DOUBLE click.** Single click is how a row gets selected;
  making it navigate would stop anyone ticking a checkbox. It is a shortcut, not
  a replacement — whatever it does must also be reachable by a visible control,
  since a double-click is unfindable and impossible on a touchscreen.
- **`onCellEdit` also sets `stopEditingWhenCellsLoseFocus`.** Without it, typing
  in a cell and then clicking Save discards what was typed: AG Grid keeps the
  editor open, the value never reaches the row, and the edit looks accepted.

### Defaults

Columns are sortable, resizable, filterable and wrapping unless a column says
otherwise. `searchPlaceholder` wires AG Grid's **quick filter** — one box
matching across every column, which is what someone means by "search this
table"; omit it and the box disappears rather than sitting there doing nothing.

`height` is a number or `'auto'`, never a percentage: AG Grid needs a resolved
height, and `height: 100%` inside a parent that has none collapses the grid to
nothing — the most common way to render an invisible table.

Modules are registered once at module scope
(`ModuleRegistry.registerModules([AllCommunityModule])`), which AG Grid v33+
requires and which must not happen per mount.

## The confirm dialog

`<ConfirmDialog>` is the native `<dialog>` element, not a Radix one. Focus
trapping, the inert background, Escape-to-close and the top layer are all
platform behaviour now — and the top layer is the part a hand-rolled overlay
usually gets wrong. Radix earns its place for the dropdown, whose keyboard model
has no native equivalent; this does not.

It opens with `showModal()` rather than the `open` attribute — `<dialog open>`
renders the element inline, with no backdrop, no focus trap and no top layer. It
looks like it works until something with a `z-index` sits on top of it.

### `m-auto` is load-bearing

A modal `<dialog>` is centred by the UA stylesheet's `margin: auto` against the
`inset: 0` it gives `dialog:modal`. Tailwind's Preflight then emits

```css
*, ::before, ::after, ::backdrop { margin: 0; padding: 0 }
```

which overrides it, because author styles beat the UA sheet — and the dialog
collapses into the **top-left corner**. Nothing about that reads as a CSS reset
problem from the outside; it reads as a broken dialog.

`m-auto` restores it and wins on specificity (0,1,0 against the universal
selector's 0,0,0). Any other native `<dialog>` in a Tailwind app needs the same
line.

The height is capped at `calc(100dvh - 4rem)` with `overflow-y-auto`, because the
UA caps a modal's height but does not make the overflow reachable — a long list
would be clipped with the buttons underneath it out of reach.

## Picking a contact (#252)

`ContactPicker` is how a person is picked anywhere a record is for someone:
the till's customer, a borrower, an investor, a booking's customer, a
supplier. One component, so learning it once is enough — and it knows nothing
about the CRM: each module passes `search(text)` ('' answers the recently
used) and, when the person may add, `adding: { duplicates, create }`, wired to
its own GraphQL operations.

```tsx
<ContactPicker
  label="Customer"
  value={picked}                      // { entry, detailId } | null
  onChange={setPicked}                // a pick, another number chosen, or null when cleared
  search={(text) => client.contacts(scope, text)}
  adding={mayAdd ? { duplicates, create } : null}
/>
```

- **A computer**: a popover under the field (`Popover`), the search focused;
  ↑ ↓ move, Enter picks only a row reached with the arrows, Esc closes.
  **A phone** (narrower than 640 px, or `layout="sheet"`): a `BottomSheet` with
  the search on top and Add pinned at the bottom.
- Results are **grouped by person**, one row per entry (Personal, each
  company) with the match highlighted (`highlightParts`) and the phone or
  e-mail that tells two Marks apart. Only the latest search's answer lands.
- **Adding** pre-fills from what was typed (`draftFromSearch`: a number goes in
  Phone, an address in E-mail), shows possible duplicates with "Use this one",
  and picks the new contact in the same step.
- **After picking**: a chip with the name, Personal or the company, and the
  number in use; "Use:" chooses another when the entry has several
  (`reachDetails`, `chosenDetail`). × clears.
- Every state is spoken and shown: loading rows, "No one matches", and a
  failure in the module's own words with "You can carry on without a …".

ARIA: the search box is a `combobox` owning a `listbox` of `group`s; the
active row is `aria-activedescendant`, so the focus never leaves the box. The
pure rules are in `contact-picker-rules.ts` (`test/contact-picker.test.ts`).

## The printer menu

`<PrinterMenu>` is the "Printers ▾" button every module that prints shows: the
workspace's printers grouped by computer (a blocked one disabled, with its
reason as the title), and on choosing one a `ConfirmDialog` of that printer's
settings for this one print. It knows printers only by shape
(`PrinterMenuPrinter`) and sends nothing: `onPrint(printer, settings)` does,
through `usePrinters` from `@kwtech/module-kit/react` (its README, "Printing on
a workspace's printers").

- **Renders nothing when `printers` is empty**, so an unbound app shows nothing.
- `settings` holds only what was chosen; one left "as the printer is set" is
  not in it. Choices are remembered per printer while the menu is mounted.
- `triggerClassName` takes the caller's own button look; `describe(printer)`
  is the dialog's first line; `fields` are the caller's own inputs above the
  printer's settings (the POS's paper size), styled with
  `PRINTER_MENU_SELECT_CLASS`.
- The rules are pure and tested: `printersByComputer`, `settingChoices`,
  `chosenSettings` (`test/printer-menu.test.ts`).

## The multi-select

A filter facet as a dropdown, showing only how many are chosen.

```tsx
<MultiSelect
  label="Tags"
  hint="All of the chosen — each one narrows."
  options={tags}
  selected={filter.tags ?? []}
  onToggle={(value) => toggle('tags', value)}
  onClear={() => clear('tags')}
/>
```

Chips are better while a facet is short and stable — everything visible, every
grouping discoverable without a click. They stop being better the moment the
list grows: eight tags fit on a line, twenty wrap into a block that pushes the
content off screen. A trigger reading `Tags (2)` costs one click and takes
constant space whatever the vocabulary does.

**The count is the load-bearing half.** A collapsed facet that does not say it is
active is how someone spends a minute wondering why a list is short. It is in
the accessible name too — `"Tags, 2 selected"` — for the same reason.

Its one non-obvious line is `event.preventDefault()` on select: Radix dismisses
on select by default, which for a multi-select means one click per re-open —
technically working and unusable for its whole purpose.

## Resizable borders

Every border a person can drag carries the same grip, `ResizeGrip`: three dots
at its middle. A bare border, or a line that appears only on hover, looks like
no handle at all, and a touch screen has no hover.

```tsx
<div role="separator" aria-orientation="vertical" aria-label="Resize navigation" tabIndex={0}
     className="group absolute inset-y-0 -right-1 flex w-2 cursor-col-resize items-center justify-center">
  <ResizeGrip onBorder active={resizing} />
</div>
```

- **The separator does the work** (pointer capture, ← → keys, `aria-value*`);
  the grip is decorative. Give the separator `group`, so the dots light up on
  its hover and keyboard focus, and centre the grip in it.
- **`onBorder`** when the edge is a panel's own border (the navigation, the
  app list, the POS order panel): the dots get a card-coloured pill, or the
  border's line would cross them. Leave it off in a gap between two panels
  (the Apps page's grid).
- **`orientation="horizontal"`** for a border that runs across (a row's).

## Debouncing a search box

```tsx
const [text, setText] = useState('');
const query = useDebouncedValue(text, 250);

<input value={text} onChange={(e) => setText(e.target.value)} />   // raw
useEffect(() => { search(query); }, [query]);                      // debounced
```

**Bind the input to the RAW value and the query to the debounced one.** Binding
the field itself to the debounced value is the classic version of this bug:
characters appear a beat after they are typed.

Debounce rather than throttle. Throttling emits during the burst, which is
exactly the prefixes nobody wanted — and responses can arrive out of order,
leaving the results showing matches for `featur`.

## Tooltips

A hint on a control is `Tooltip`, never the browser's own `title`: a `title`
ignores the theme, takes over a second to appear and never shows for a keyboard.

```tsx
<Tooltip text="Empty this cell" side="bottom" align="end" describes={false}>
  {(tooltip) => (
    <button type="button" aria-label="Empty this cell" onClick={clear} {...tooltip}>
      <X aria-hidden className="size-4" />
    </button>
  )}
</Tooltip>
```

- **It shows** after 350ms of hover, and at once on keyboard focus. A press,
  Escape, a scroll or the pointer leaving hides it. Touch gets none.
- **`side`** (`top` | `bottom` | `left` | `right`) and **`align`** (`start` |
  `center` | `end`) place it. ⚠ It does not flip at the screen's edge: pick the
  side with room, and `start` / `end` for a control in a corner.
- **It is drawn on `<body>`, fixed**, so a scrolling list or a clipped panel
  cannot cut it off, and it adds no wrapper around the trigger.
- **`describes`** (default true) also gives the text to a screen reader as the
  control's description. Pass `false` when the control's `aria-label` already
  says the same words, or they are read twice.
- ⚠ **Spread the trigger props last, or call both.** A control with its own
  `onKeyDown` or `onPointerDown` must call the tooltip's too.
- ⚠ **A `disabled` button shows no hint** (it fires no pointer events). When
  the hint says why something is unavailable, use `aria-disabled`.
- `tooltipPosition(anchor, side, align)` is the pure rule, tested.

Used by notes and the Apps page.

## The date picker

A day is picked with `DatePicker`, never `<input type="date">`, whose calendar
ignores the theme and whose typed format follows the machine's locale.

```tsx
<DatePicker
  aria-label="First day"
  value={fromDay}                 // 'YYYY-MM-DD' or null
  today={workspaceToday}          // ⚠ the WORKSPACE's day, from the caller
  max={toDay}                     // min / max: inclusive, days outside greyed out
  clearable={false}               // hides *Clear* where a day is required
  onChange={(day) => day && setFromDay(day)}
/>
```

- ⚠ **`today` is required.** `web-ui` knows no workspace, so the caller passes
  `zonedDayKey(now, useWorkspaceTimeZone())` or its module's own helper
  (`workspaceTaskDay`). The browser's day would disagree with what the module
  calls today for anyone in another zone.
- ← → a day, ↑ ↓ a week, Home / End, Page Up / Page Down a month; Enter picks.
- It opens in `Popover`: fixed, placed by `popoverPlacement` (pure, tested),
  flipping above the trigger when there is no room below, and drawn inside the
  trigger's `<dialog>` when it has one, so it is never behind a modal.
- The calendar's rules (`monthCells`, `calendarKeyMove`, `addDays`, the labels)
  are exported and tested in `test/calendar.test.ts`.

- `aria-invalid` marks a day a form refused: the trigger takes the destructive
  border, and a screen reader hears it with the field.

Used by tasks, the books (the Money tab and every dated form), the point of
sale's custom range, booking (the day list, its dialogs, closing a day and both
public pages) and the subscription form's renewal date. There is no
`<input type="date">` left in the repository (issue #4); keep it that way.

## A list and its detail drawer

A view that opens on a list and shows one row's detail uses `ListDrawer`: the
list at full width, and the detail sliding in from the right over it.

```tsx
const around = listNeighbours(rows.map((row) => row.id), selectedId);

<ListDrawer
  label="order"                       // the accessible name, and "Previous order" / "Next order"
  list={<ul {...LIST_KEYS}>…</ul>}
  detail={selectedId ? <OrderDetail key={selectedId} … /> : null}   // null: no drawer
  onClose={() => setSelectedId(null)}
  step={{
    onPrevious: around.previous ? () => setSelectedId(around.previous) : null,
    onNext: around.next ? () => setSelectedId(around.next) : null,
    position: around.position,       // "3 of 20"
  }}
/>
```

- **It closes three ways:** its Close button, a press outside it, and Esc. Esc
  is prevented there, so an app's own Esc handler does not also fire, and a
  `<dialog>` opened from the drawer takes its own Esc first.
- **Inside its panel, not the viewport** (`absolute`): on the Apps page an app
  may be one cell of a grid, and must not cover the apps beside it. The parent
  must be a flex column with a height; the list behind is `inert` while open.
- **The raised surface (`card`) over a black scrim**, lighter on a light theme:
  a scrim in the theme's foreground lights the list up on a dark theme.
- **`listNeighbours(ids, current)`** is pure: the rows either side of the open
  one in the list AS SHOWN, and nothing for one that is not in it.
- ⚠ **A row with `sr-only` text needs `relative`** on the row, or that text
  does not scroll with the list and the app grows a second scrollbar.

Used by the point of sale (orders, items, customers) and the books (investors,
loans).

## Arrow keys through a list

Any list where a person picks one row of several takes ↑ ↓ (and Home / End)
to move the focus, and Enter to open the row in focus:

```tsx
const listRef = useRef<HTMLUListElement>(null);

<input onKeyDown={searchIntoList(listRef)} />   {/* optional: ↓ leaves the search box for the list */}
<ul ref={listRef} {...LIST_KEYS}>
  <li><button type="button" {...LIST_ITEM} onClick={open}>…</button></li>
</ul>
```

- **Each choice is a real `<button>`.** Enter and Space click it natively, so
  nothing here "simulates" a click, and a row behaves the same whether it was
  reached by mouse, Tab or an arrow.
- **Moving never opens anything.** Focus moves, Enter decides.
- Disabled choices are skipped, and the ends wrap.
- Keys typed into an input inside the list stay the input's own, and arrows
  with a modifier are left alone (the notes list reorders with
  Ctrl+Shift+arrows).
- The handler stops the key, so an outer listener (the point of sale's till
  moves between cart lines on ↑ ↓) does not also act on it.

Used by the point of sale (pending orders, variants, orders, customers, unpaid orders in reports,
items), the books (investors, loans), tasks (the list view), notes (the index)
and chat (the conversation list).

## Tones

`playTone`, `unlockTones` and `toneState` at the package root synthesise short
sounds with Web Audio. They power chat's message tone and the queue board's
call chime. There is no React and no dependency, and `window` is touched only
when a sound is asked for.

```ts
import { playTone, toneState, unlockTones } from '@kwtech/web-ui';

playTone({ notes: [{ hz: 660, at: 0, ms: 110 }, { hz: 990, at: 80, ms: 200, shape: 'decay' }] }, { peak: 0.3 });
```

- **The engine is shared; the sounds are not.** Each module keeps its own
  catalogue, because which sound a message or a call makes is that module's
  decision.
- ⚠ **Browsers block audio until a user gesture.** Call `unlockTones()` from a
  click handler, never an effect. Until then `toneState()` is `'locked'` and
  every tone is skipped silently. A screen nobody touches, such as a TV, should
  ask for the one tap.
- ⚠ **`playTone` never throws.** A mistake in a note shows up as silence, so
  keep every frequency positive: the Web Audio API throws on a zero ramp target.
- **`peak` defaults to desk level (0.14)** and is capped at 0.5, because
  overlapping notes past that clip into distortion.

## Bottom sheets (phones)

`BottomSheet` (and `BottomSheetRow`) from `@kwtech/web-ui/react`: a panel
rising from the bottom of a phone's screen — a native modal `<dialog>` (focus
trapped, Esc and the backdrop close it, the page behind inert), with a handle
and swipe-down to close, an optional `footer` kept in view, and on a tablet a
card floating above the bottom edge. Every sheet on the phone layout uses it
(issue #22): the frame's account and switcher, the inbox's filters, notes' and
tasks' actions and filters.

Its motion is kept cheap for a phone's GPU (issue #131), and a change to it
should keep it so:

- **It animates `transform` and `opacity` only.** The rise and the backdrop's
  fade are `animate-sheet-rise` / `animate-sheet-fade`, declared in `base.css`.
  They are not tw-animate's `slide-in-from-bottom`, whose keyframe also
  animates `filter`, which phones repaint on the CPU.
- **No backdrop blur.** Blurring the page behind a sheet as it rises is redrawn
  every frame, and that was most of the lag.
- **The swipe writes the element's style directly**, never React state, so
  dragging doesn't re-render the sheet's rows on every pointer move.

## Spreadsheets: import and export (issue #35)

Reading and writing `.xlsx` in the browser, and the screens around it. The
rules a module's sheets follow — columns, reading cells, the import plan — are
`module-kit`'s (`src/spreadsheet.ts`); this is the file and the UI.

- **`exceljs` is an optional peer, loaded only when used** (a dynamic import in
  `workbook.ts`): about 265 KB compressed, paid by the screen that opens an
  import or an export, never by every page. An app that offers either lists it
  (`web-app` does, from the pnpm catalog).
- **The shapes are structural.** `web-ui` imports no `@kwtech` package, so
  `WorkbookSheet` and `WorkbookColumn` (`workbook-rules.ts`) are the parts of
  `module-kit`'s `SheetSpec` it needs: pass a `SheetSpec` as it is.
- **`writeWorkbook({ readMe, sheets })` → `Blob`.** A Read me tab first, then
  each sheet with a bold, frozen heading row. `rows` are in the module's units
  (money in centavos, written as pesos with 2 decimals; yes/no as Yes/No);
  without `rows` the sheet gets its columns' `example` row — the template. On
  the rows written and `WORKBOOK_PREPARED_ROWS` (1000) below: `textFormat`
  columns are text (so Excel keeps 007), and dropdowns for yes/no, `choices`
  and `listFrom` (another tab's column). A list Excel would reject (past 255
  characters) gets no dropdown; the import checks the value anyway.
- **`readWorkbook(file)` → every tab as rows of RAW cells** with the row number
  Excel shows; hand a tab's rows to `module-kit`'s `readSheet`. Only `.xlsx`, up
  to `WORKBOOK_MAX_BYTES` (5 MB) and `WORKBOOK_MAX_ROWS` (10,000) a tab; each
  refusal is a sentence (`checkWorkbookFile`).
- **`downloadWorkbook(blob, workbookFileName(what, whose, dayKey))`** — the day
  is the WORKSPACE's (`useWorkspaceTimeZone`), never the browser's.
- **`ImportWizard`**: Upload → How (Add and update, or Replace) → Check →
  Done. It knows nothing about what is imported: the module's `preview(reading,
  mode)` says what the file would do, per sheet (counts, problems on their row
  and column, what Replace archives, a tab missing from the file), and
  `apply(reading, mode, skipErrorRows)` does it — handed the FILE again, so the
  module plans afresh and its mutation checks every row once more. ⚠ Nothing
  changes before the last step, and rows with errors stop the import unless the
  person ticks "skip the rows with errors"; a problem with the whole file never
  can be skipped (`importBlocker`). `onTemplate` offers the template on the
  first step; `done` is the last step's way on ("Go to Items").
- **`ExportDialog`**: which sheets (all by default) and whether archived rows go
  in (on by default); the module writes the file in `onExport`.

