# @kwtech/module-print-studio

A layout studio for a print shop, run as a **sub-app** on the workspace's Apps
page (`module-app-hub`). Staff make a **layout** — a paper, its printable area,
and the cells that divide it — then put photos in the cells and get a PDF at
exact physical sizes: sheets of ID photos, photo sizes, combinations. A PDF
document is printed as whole pages instead, and a document can be **written**
here and printed the same way (see "Writing a document" below). One photo can
also be printed as a **poster**, across several sheets to glue together (see
"A poster" below, #329).

It is **print and go**: photos, documents and the result live in the browser's
memory only. **No file is ever uploaded or stored.** What the server keeps is
layouts, calibration profiles and a print history of file **names**.

The plan and the decisions behind it: `docs/PRINT-STUDIO-PLAN.md`. The decision:
PLAN §13, 2026-10-05. Printing on a shop's own printers is a separate module
(`module-print` and the print agent), reached through a port: see "Printing
on the workspace's printers" below. Receipts for other modules are not built.

## In a Next.js app

```ts
// apps/web-app/src/modules.ts
import { studioWebModule } from '@kwtech/module-print-studio/react';
const FEATURE_MODULES = [..., studioWebModule()];
```

It contributes one sub-app (key `studio`, "Print Studio", icon `images`, order
70), no routes and nothing in the drawer. The app must know the icon name
`images` (`apps/web-app/src/components/layout/nav-icons.ts`). Not `printer`:
that is the Printers app's, which sits beside this one.

It lays out by the width of its BOX, not the screen. The layout editor is
desktop-first and asks for more room in a narrow box.

Five sections: **Print** (photos in a layout, one photo as a poster, or a document), **Layouts** (your
own, shared ones, presets, and the editor), **History**, **Calibration** and
**Shortcuts** (the workspace's keys).
Print stays mounted while another section is open, because it holds the chosen
photos and nothing else does.
The editor is one component with two purposes (`EditorPurpose`): `save`, in
the Layouts section, and `once`, on the Print screen, where it asks for no
name, tag or audience and calls nothing.

Rendering is in the browser: `pdf-lib` writes the result; `pdfjs-dist` draws a
PDF's pages for the document preview, and `heic2any` decodes HEIC photos —
each of those two loaded only when needed. **Photos accepted:** JPG (also
as `.jfif`, what a photo downloaded from Messenger is saved as — the shop's
most common file), PNG, WebP, HEIC/HEIF, and GIF as a still (its first
frame); a PDF only as whole pages (`isPhotoFile`, `STUDIO_PHOTO_ACCEPT`). All three are this package's own
dependencies, and none needs a file served by the app (`pdfjs-dist` runs on
the main thread, with no worker URL).

The user manual's chapter is `STUDIO_MANUAL`, from `@kwtech/module-print-studio/manual`
(`src/manual/`, one file per section, #311). The Printers section is not here:
`module-print` contributes it, and the app appends it to this chapter.

## In a NestJS app

```ts
studioServerModule({
  prismaProvider: studioPrismaProvider,
  prismaWriteProvider: studioWritePrismaProvider,
  limitCheckerProvider: { provide: STUDIO_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },
  accessCheckProvider: { provide: STUDIO_ACCESS_CHECK, useFactory: … },
  memberDirectoryProvider: { provide: STUDIO_MEMBER_DIRECTORY, useFactory: … },
  resolveActorId: (request) => resolvePrincipal(request)?.userId,
  logRetentionDays: 90,
})
```

| Port / option | Asked | Unbound means |
|---|---|---|
| `STUDIO_PRISMA`, `STUDIO_PRISMA_WRITE` | every read and write | the module cannot start |
| `STUDIO_LIMIT_CHECKER` | when a layout is created or duplicated | the **declared default** cap (100), never unlimited |
| `STUDIO_ACCESS_CHECK` (`holdsManageAll`) | only to change somebody ELSE's SHARED layout, or read everybody's history | **no**: you act on your own only |
| `STUDIO_MEMBER_DIRECTORY` | names beside shared layouts and history entries | no names: "a member" |
| `logRetentionDays` | by `studio.prune_logs` | 90 days |

Also add the registries to `seed/registry.ts` (`features`, `limits`,
`processes`), grant the presets in `seed/app-roles.ts`, sell the keys in
`seed/plans.ts`, and keep `studio_log` out of the public dev snapshot
(`seed/snapshot.ts`).

**Not live.** There is no subscription: a shared layout somebody else changed
shows when the Layouts section is opened again.

## Vocabulary

| Word | Means |
|---|---|
| **Unit** | every length is a whole number of **hundredths of a millimetre**; an inch is exactly 2540 (`src/domain/units.ts`) |
| **Paper** | a built-in size (A4, short bond, long bond, legal, 2R–8R, S8R) or a typed one, always stored portrait |
| **Printable area** | the sheet less its four margins — what the printer can reach |
| **Cell** | one place a photo goes, measured from the printable area's top left |
| **Layout** | a paper, an orientation, margins, the EXACT cells drawn, how they are measured (**sizing**), and the border printed around them |
| **Border** | the line around each cell, to cut along: on or off, solid or dashed, a thickness, grey or black. Saved with the layout; the Print screen can change it for one print |
| **Inner border** | a band of colour inside a cell, between its edge and its photo, like the white edge of an instant photo (#277, `domain/mat.ts`, `StudioCell.mat`): each side's width, a colour (swatches, a picker or a hex code) and a style (solid, dashed, dotted, double). None by default. Set in the layout editor's Cell group for every selected cell at once ("Mixed" where they differ, one undo step). The photo fills what is left (`photoArea`). With the border's guides on, the guide is drawn around the cell AND around the photo. ⚠ A width, a resize or another paper that leaves the photo under 5 mm is refused (`mat_too_wide`), never shrunk; a percent layout keeps it in millimetres. It turns with its cell and is copied with it |
| **Sizing** | how a layout's cells are measured, chosen in the editor under "Paper and margins" (`spec.sizing`, absent = `fixed`). **Exact size** (`fixed`): every cell keeps its size on any paper. **Percent of the page** (`percent`): every cell keeps its share of the printable area, so the layout follows the paper. ⚠ A percent layout still STORES its cells in units, as they are on the paper it was made on; the shares are worked out when another page is asked for (`layoutOnPage`, `scaleCells`, rounded per edge so touching cells stay touching). Margins are never scaled. In a percent layout the editor shows and reads a selected cell's four numbers in %, and changing the paper, orientation or margins there resizes the cells. The Page Grid presets are percent; the ID and photo sheets are fixed |
| **Paper for one print** | the Print screen's paper and orientation choice: a print of a layout may go on another built-in paper than the one the layout was made on, and may be turned the other way (Portrait / Landscape, under the paper list), with the same margins. The layout itself is never changed. A `fixed` layout's cells stay exactly where they were drawn, measured from the top left; a `percent` layout's are resized to the page, and the photos placed and their frames carry over. A paper or a way round is choosable only when the cells can go on it (`checkLayoutOnPaper`: a fixed cell would hang over the edge, or a percent cell would shrink under 5 mm). The papers are checked the way the print is turned now, and the orientations on the paper chosen now; what does not fit stays shown, disabled, with the reason under the choice (`view/print-paper.ts`, `printPage`). Held in memory for that print, like the border |
| **One-time layout** | a layout for the print in hand, made or changed on the Print screen and **never saved**. Two ways in. The **One-time layout** button at the top of the gallery opens the editor on an empty sheet; its button is "Use for this print". And **Adjust**, beside Change on the chosen layout's card, opens the editor on that layout AS IT PRINTS NOW (this print's paper, way round and border): cells are moved, resized, added or removed, and the saved layout or preset is as it was. The photos already placed stay (`refitPages`): in their cells when the number of cells is the same; else each page keeps its one photo in every new cell; else one per cell in reading order, only the photos that were placed. A photo that changed cell starts centred. Held in memory like the photos, and gone with Change or a reload. It writes nothing, so it needs only `studio:read`. ⚠ It needs at least one cell. The history records it with **no layout id**, as "One-time layout" or "<name>, adjusted" (`printLayoutName`) |
| **Tag** | what kind of work a layout is for ("ID", "Photo Print"): ONE per layout, free text of at most 30 characters, or none. The screens show the layouts of one tag together, the untagged last. Compared without case or spacing (`studioTagKey`), so two spellings are one shelf |
| **Photo batch** | each upload on the Print screen (a press of Add photos, or a drop) is a batch, numbered from 1, and the tray shows the photos grouped by it ("Batch 2 · 5 photos"), each with a number badge: its place in THAT upload's selection, in the order the browser handed the files over (`StudioPhotoTag`, `tagUpload`, `photoBatches`). ⚠ The number is the place in the selection, not among what loaded: a file that could not be read leaves its gap (1, 2, 4). A batch number is never reused while the photos are held (emptying batch 1 leaves batch 2 as it was), and starts at 1 again after Start over. Taken when an upload FINISHES reading, and added onto the photos as they are then, so an upload dropped while another is still reading neither shares its number nor loses the other's photos. Held in memory, like the photos. **A batch is placed whole** (`fillFromCell`): drag its header onto a CELL and its photos go in number order into the empty cells FROM THAT CELL onwards, in reading order across the pages, adding pages as needed. Dropped on the sheet but on no cell, it starts at the first cell of the page in view; pressed, at the selected cell, else the first cell of the page in view. ⚠ It never takes a filled cell: one in the way is stepped over, and a drop on a filled cell starts at the next empty one. Past 50 pages the rest are said to be left out. The view moves to the page its first photo went on |
| **Background picture** | a picture behind the photos on every page, for ONE PRINT (`domain/background.ts`, `BackgroundCard`): chosen on the Print screen, read like a photo (`loadPhoto`) and held in the tab, never uploaded or saved, released with Start over. It starts filling the printable area; its card sets the **opacity** (0–100%) and the **size** (as % of the page's width, always at the picture's own shape), with **Fill**, **Fit** and **Centre**. **Move and resize on the sheet** lays a layer over the sheet (`BackgroundMover`): drag to move, drag the corner to resize; the photos are held still until Done or Esc. Drawn first by `drawSheet`, under the photos, the border and the texts, moved by calibration like a cell, and ⚠ cut at the printable area. Its place is in SHEET coordinates and may hang past the paper (at least 5 mm stays on it). Recorded in the history by its file name. A print of the background alone may be made |
| **Text** | words printed on the sheet (`spec.texts`, `texts.ts`): as many as needed, each one or more lines, in one of eight system fonts (`STUDIO_TEXT_FONTS`), a size in points (stored in units, 4–200 pt), a weight (light, regular, semibold, bold), italic, underline, strikethrough and any colour. Placed from the printable area's top left like a cell, over the photos. Added from the Layout group's **Text** part, dragged anywhere in the printable area (kept wholly inside it by measuring), nudged with the arrows, copied and removed with the cell keys — a copy starts at the text's BOTTOM LEFT corner plus the panel's "Copy: right / down" offset (`textCopyPosition`), so copies stack down the sheet; the right panel's Text card sets the rest. ⚠ **Static on the Print screen**: `drawSheet` draws it into the preview and the PDF, and nothing there selects or changes it. The one-time layout and Adjust have the same text tools. On another paper a percent layout's text keeps its share and a fixed one its place, pulled back inside the area either way; the font size never scales. The server checks where a text starts, not its width (the browser's font decides that); the renderer cuts what runs into the margin |
| **Cell label** | the size's name written on a cell in the editor. Its font size comes from the cell AND the label's length (`cellLabelSize`), so a long one ("54 × 85.6 mm") stays inside its own cell |
| **Private / shared** | `visibility`: `private` (the owner only, whatever keys anyone holds) or `workspace` |
| **Preset** | a layout that ships with the studio: the operator's own ID packages and photo sheets on A4, written out exactly as they drew them. Each has a **tag** (`STUDIO_PRESET_TAGS`: ID, Photo Print, Page Grid — the last being whole-A4 grids of equal cells) and the screens show one Ready-made shelf per tag (`studioPresetGroups`). Using or copying one makes no row |
| **Frame** | how a cell shows its photo: zoom, position, a quarter turn, and a **mirror** sideways or upside down (`mirrorH` / `mirrorV`, absent when off). Kept per cell, and changed for every SELECTED cell at once: several can be selected, on any page. ⚠ A cell's mirror is THIS CELL's (another holding the same photo is unchanged); the photo panel's Flip is the photo's, for every cell. The two combine (`frameFlip`, two on one axis undo each other) for drawing, dragging and free placement, and a mirror reverses a turn, so **Turn left / Turn right** step the stored turn by how the cell is mirrored (`turnFrame`) and always turn the way they say on screen. Reset clears the zoom, the move, the turn and the mirror. Turn left is `Shift+R` by default (`turnPhotoLeft`); Turn right keeps the stored name `turnPhoto`. In the Image group (the right panel, #245), − and + zoom a point (1%) a press and repeat while held, and the slider's scale is proportional (`view/zoom-slider.ts`), as fine at 100% as at 400%; it runs 100–400% (10–400% placed freely), the buttons reach the rest. The zoom KEYS still step 10% |
| **Selection rectangle** | on the Print screen, dragging from the paper, the margin, the grey around the sheet or an EMPTY cell draws a rectangle, and every cell of the page shown that it overlaps is selected (`cellsInRect` in `domain/marquee.ts`, the rules in `view/marquee.ts`, the pointer in `use-marquee.ts`). A drag on a photo still moves the photo; Alt + drag draws from one. Plain replaces the selection, Ctrl/⌘/Shift adds to it, Esc during the drag puts it back, and a click on the paper clears it. Held at the view's edge it scrolls. On touch a finger rests 400 ms first, so a quick one-finger drag still scrolls the view. **The layout editor has the same rectangle** (every view that edits a layout: the Layouts tab, the one-time layout, Adjust), and there the selected cells move together when one is dragged or an arrow is pressed, and Width, Height, Left, Top, Turn, Copy and Remove act on all of them — all or nothing (`moveCells`, `resizeCells`, `rotateCells`, `duplicateCells`, `removeCells`). A click on one of them selects it alone, Ctrl/⌘/Shift + click adds or removes one. **In the editor the rectangle takes TEXTS too** (issue #57), and Ctrl/⌘/Shift + click on a text adds or removes it. Texts with cells, or several texts, are one group (`domain/group.ts`): a drag on any of them or an arrow moves the whole group, clamped as one so its shape never changes, and refused whole if a cell would land on another. Delete removes it, and Copy copies it keeping its shape (the cells decide where, and the texts follow). Turn turns the cells only. One text alone keeps its style panel. On the Print screen texts are fixed and not selectable |
| **Free placement** | a frame marked `free`: the photo no longer has to cover its cell. It can be any size down to 1% and anywhere in the cell, past the cell's edge too, but the CELL still cuts it: only the photo moves, never the layout. Off by default; switched per selection in the Cell group (the right panel), and switching never moves the photo |
| **Fine angle** | a free frame's `tilt`, −45° to 45° to a tenth (#244): a photo taken a little crooked, straightened. In the Image group, beside Zoom and Turn: a slider (arrows 0.1°, Shift+arrows 1°), the angle typed, and **0°** to reset it; disabled, it says why under it. ⚠ ONLY A FREE FRAME CARRIES IT (`clampFrame` drops it): a covering photo would have to grow to hide its tilted corners, changing the zoom and crop people set. So the controls are disabled, saying why, unless every selected photo is placed freely (`view/tilt-control.ts`), and turning Free placement off puts the angle back to 0° in the same undo step. Set as it LOOKS (`tiltFrame`, reversed in the stored frame on a mirrored photo, as `turnFrame` does); adds to the quarter turns, which keep it; the renderer turns by both (`frameAngle`). One slider drag over any number of cells is one undo step; a typed angle is one step when committed. Reset framing clears it too. A frame from before reads as 0° |
| **Rulers** | optional rulers on the top and left EDGES of the Print preview's panel (photos and documents), in mm, cm or inches. They stay on the panel while the sheet scrolls and zooms under them, read from the paper's edge (the frame measures the element marked `data-studio-paper`), mark the selected cell, and follow the mouse: a line on each ruler where the pointer is, with a tag reading its exact distance from the paper's edge (`rulerReading`). Chosen from the view's floating bar, off by default, and held IN MEMORY only (the studio writes nothing to browser storage), so they are off again after a reload. Screen only: never printed |
| **Pager** | the pages (or a document's sheets), floating in the preview's bottom left corner opposite the zoom: previous, at most seven numbers with "…" for the rest (`pagerItems`), next. For photos, "Add a page" and Remove sit beside it |
| **Layout editor layout** | the Print tab's arrangement (`StudioWorkspace`, #245): on the LEFT the Paper group (paper, orientation, units, margins) and the Layout group (add cells, how the cells are measured, Text, cut lines and border with Remove every cell); the sheet in the middle under its toolbar; on the RIGHT what is selected, as the Cell group (a cell's numbers, copies, turn, remove; several cells or cells with texts as one group) or, for one text, a Text card in the Cell colour (font, size, weight, colour, position), with the Image group greyed (*Photos go in on the Print tab*); **Output** under it: who can use it and Save layout (Use for this print, for a one-time layout). The name, the tag and Cancel stay in the bar above; the status line and the shortcut bar run under everything. Below `@2xl` there is no editor: a note asks for a wider panel, or the studio opened by itself (desktop first). Both side panels are **resizable** by the three-dot grip on their edge (drag, ← → on the focused grip, double-click for the default) |
| **Five groups** (#245) | every option of the Layout and Print tabs belongs to ONE of five groups, in one order from the paper down to the photo (`view/groups.ts`): **1 Paper** (the whole sheet: paper, orientation, margins, background), **2 Layout** (every cell: adding cells, gap, texts, cut lines and border; on Print, Edit cells / Change layout and how photos fill the cells), **3 Cell** (the selected cells: size and position, copies, free placement, the cell's mirror), **4 Image** (the photo in those cells: zoom, turns, fine angle, Reset; then "Every cell with this photo": brightness, contrast, warmth, colour, trim, flip), **5 Output** (copies, calibration, Print and Download, Start over). Each is a `GroupCard` (`group-card.tsx`): an icon and a colour of its own, its name, and what it applies to; a foldable one says its summary while folded. The hues are literal, the same in every palette (the theme's tokens say what a thing IS, not which group); the sheet repeats them: selected cells are outlined in the Cell violet |
| **Print screen layout** | `StudioWorkspace` (#245), the same on both tabs: the sheet's groups (Paper, Layout, then the photo tray, which is the content, not an option) on the LEFT; the sheet in the middle under ONE toolbar (Undo, Redo, the pager, + Page, the rulers and the view zoom: `SheetFrame toolbarOnTop`); what was clicked on the RIGHT (the count and Deselect, then Cell and Image), and Output under it, always in view. Wide (`@5xl`) three columns; in the middle (`@3xl`) the right panel floats over the sheet's top right corner and Output sits under the left; narrow, one column: sheet, right panel, Output, left. Both side panels are **resizable** by their three-dot grips (`PanelEdgeHandle`, `view/panel-width.ts`). The widths last while the studio is open and are not stored: the studio writes nothing to browser storage. The photos-or-PDF switch is the first thing in the left panel |
| **Photo edit** | what was done to a PHOTO — crop, flips, lighting, style and sharpness — followed by every cell holding it |
| **Style** (#280) | a look laid on a photo after its lighting, at a strength of 0–100 %: Black and white, Noir, Sepia, Vintage, Warm, Cool, Kodachrome, Polaroid, Technicolor, Brownie. Chosen from swatches of THE photo in each style, under Style in "Every cell with this photo". With it, **Sharpness** from −100 (softer) to +100 (sharper), sized in millimetres on paper so the screen and the PDF agree |
| **Result** | the PDF made in the browser, held in memory until downloaded or cleared |
| **Calibration profile** | one person's scale and shift for one printer and paper, from a measured ruler page |

## The domain entry point

`@kwtech/module-print-studio` is pure: no Prisma, Nest or React.

- **Making a layout** (`place.ts`): `addBlock` (rows × columns of a size,
  placed together, at a dropped point or the first free place), `addAt`,
  `fillWithSize`, `addOfSize`, `splitIntoGrid`, `moveCell`, `resizeCell`,
  `rotateCell`, `duplicateCell`, `snapPosition`. Deterministic; run only in the editor.
  **Copy** (`duplicateCell`) puts the copy BESIDE the cell: its top left at the
  cell's top right corner, plus an offset the selected-cell panel sets ("Copy:
  right", "Copy: down", 0 and 0 by default, negative allowed, held for that
  editor only). With no room there it goes to the first free place, and says so.
  In the editor's "Add cells" card, **Equal grid** is `splitIntoGrid` with a
  live picture: so many across, so many down, an optional gap. ⚠ It replaces
  every cell, and asks first when there are any.
- **What may be saved** (`layout.ts`): `prepareLayoutSpec` rebuilds a spec from
  known fields and bounds every number. It is the only way a spec reaches the
  database, and the same `checkCells` the editor runs.
- **Inner borders** (`mat.ts`, #277): `photoArea` and `photoCell` (what a
  photo fills), `checkMat` and `largestMatSide` (how wide), `withMats` (the
  selected cells changed together, or none), `turnMat`, `matSelection` (shared
  or `mixed`), `readMat` / `readCellMat` (what may be saved, through
  `prepareLayoutSpec`) and `matStrokes` (the strokes both the editor and the
  canvas draw).
- **Filling** (`fill.ts`): `planFill` for the four ways — the same photo in
  every cell, one per cell in reading order (adding pages), one photo per page,
  or by hand.
- **Framing and editing** (`slot-fit.ts`, `adjust.ts`): `sourceRect`,
  `panFrame` (a photo dragged inside its cell), `effectiveDpi`, and lighting as arithmetic on pixels so the preview and the
  result agree. Styles and sharpness (`style.ts`, #280): `STUDIO_STYLES`,
  `mixColorMatrix` (a strength is the style's matrix mixed with "no change": exact, no copy of the pixels),
  `planSharpness` (millimetres on paper to pixels at the drawing's dpi), `unsharpPixels`. Free placement: `freeRect` (where a free photo lies),
  `keepInCell` (half of it always left in its cell), `setFreePlacement` (on or off
  without the photo jumping), `zoomFrameBy` and `resetFrame` (which keep the
  switch).
- **Tags** (`tags.ts`): `prepareLayoutTag` (what may be saved),
  `groupByStudioTag` (the shelves) and `studioTagSuggestions` (what the editor
  offers). ⚠ On `updateStudioLayout`, leaving `tag` out keeps it and an EMPTY
  STRING takes it off. The editor's tag box is the module's own combobox
  (`TagInput`), not an `<input list>`: it offers the tags in use, and what is
  typed is the value.
- **Who may** (`access.ts`): `canSeeLayout`, `planChangeLayout`,
  `checkShareLayout`. ⚠ Somebody else's private layout is `not_found` from every
  check, and no key overrides that.
- **Documents** (`page-layout.ts`): `parsePageRange`, `sheetSlots`,
  `placeInSlot`.
- **Text on a layout** (`texts.ts`): `newText`, `placeText` (kept inside the
  area), `textsOnArea` (another page), `checkTexts` and `readText` (what may be
  saved, through `prepareLayoutSpec`), `textUnits` / `textPoints`.
- **Written documents** (`custom-document.ts`): `toEditorPixels` and the point
  conversions, `checkDocumentSetup` (margins that leave room for the text, on
  the sheet as turned), `defaultDocumentSetup`, `fitImageToPage`, and
  `prepareDocumentFile`, the only way a saved file is read back.
- **Calibration and the history** (`calibration.ts`, `log.ts`).
- **Shortcut keys** (`keymap.ts`): `STUDIO_KEY_ACTIONS`, `STUDIO_DEFAULT_KEYMAP`,
  `validateStudioKeymap` (run by the settings screen AND the server),
  `effectiveStudioKeymap` (a saved keymap over the defaults; never trusts what
  was stored, and an action added later never takes a saved key: it gets the
  next free one), `studioKeyOfPress`. The arrows and Esc are fixed and not in the
  map.
- **A poster** (`poster.ts`, #329): `defaultPosterSpec`, `posterTileSize`,
  `posterSize`, `checkPosterSpec` and `posterRefusalMessage`, `posterTiles`,
  `overlapBands`, `posterLabelPlace`, `posterTilesToPrint`, `posterFrame`,
  `posterFitZoom`, `posterImageSize`, and `clipTarget` (what the renderer
  draws of a photo for one sheet).
- **Undo** (`undo.ts`): `startUndo`, `commitUndo` (a change, with an
  optional gesture that joins a slider's or a drag's events into one step),
  `undoStep`, `redoStep`, `undoLabel` / `redoLabel`, `undoStates`.
  `STUDIO_UNDO_LIMIT` (100 steps) and `STUDIO_UNDO_GESTURE_MS`.

## Undo and redo

Both the Print screen and the layout editor have Undo and Redo (issue #52):
buttons at the foot of the sheet that say what they would do ("Undo: zoom"),
and **Ctrl+Z**, **Ctrl+Shift+Z** and **Ctrl+Y**, which can be rebound
(`undo`, `redo`, `redoAlt`, and `undoLayout`, `redoLayout`, `redoLayoutAlt`).

- **What a step holds.** On Print, one `StudioPrintSheet`
  (`react/view/undo-steps.ts`): the photos in the tray and in the cells, the
  frames, the photos' edits, the border and guides, the paper and way round,
  the background and the layout as adjusted for this print. In the editor, the
  layout spec. The selection, the page shown and the view's zoom are not
  changes. Neither are the copies, the calibration, or the editor's name, tag
  and audience.
- **One gesture is one step**: a whole drag, a slider, a held − / + or zoom
  key, a run of arrow nudges. A change applied to several selected boxes is
  one step.
- **Photos are held by id.** A decoded photo is released once no step names
  it, so a photo removed from the tray can still come back. Start over clears
  the history and lets go of every photo.
- **Typing is the field's.** In a text field the keys undo the typing. On a
  slider or a tick box, Ctrl+Z is the screen's.
- **Nothing is saved.** The history is the screen's state, and it goes when
  the layout changes or the page reloads.

## Printing on the workspace's printers

The studio uses the one printer port every module shares: `usePrinters(scope)`
from `@kwtech/module-kit/react` and `PrinterMenu` from `@kwtech/web-ui/react`
(module-kit README, "Printing on a workspace's printers"). The app binds it
once, in a client file:

```tsx
// apps/web-app/src/app/providers.tsx
import { PrinterProvider } from '@kwtech/module-kit/react';
import { createPrintTarget } from '@kwtech/module-print/react';

const PRINT_TARGET = createPrintTarget();
<PrinterProvider printer={PRINT_TARGET}>{children}</PrinterProvider>
```

| The port | Asked | Unbound means |
|---|---|---|
| `printers(scope)` | when the output bar appears, each time the menu opens, and after each print | no "Print on" choice: Download and the browser's print window only |
| `print(scope, { printerId, pdf, width, height, settings })` | when Print is pressed in a printer's settings | — |

- **Three buttons**: Print (the browser's own window, always), **Printers**,
  and Download PDF. Printers exists only when the port is bound AND it has a
  printer to offer. It opens a menu of them, by computer; one whose computer
  is offline is listed and cannot be chosen.
- **Choosing a printer opens its settings for this print**: whatever the
  binder offers for it (a paper type and a quality, from `module-print`),
  starting on what the printer is set to. Print there is what sends it. What
  was chosen is remembered per printer, in the page's memory only.
- ⚠ The studio does not know what a setting is: it shows a label and options
  and hands back the key with the id chosen.
- The studio hands over the result's PDF and the sheet's size. The paper, the
  job and the wording of every refusal are the binder's.
- ⚠ **This is the one way a result leaves the browser**, and only on that
  press. It goes to the shop's own computer and is saved nowhere on the way
  (PLAN §13, 2026-10-07).
- A print that was sent is recorded as `sent_to_print`; one that was refused
  is not recorded.
- ⚠ Through context, not an option of `studioWebModule`: a sub-app's element
  is made on the server, and functions cannot be passed from there.

## Writing a document

On the **PDF document** side of the Print screen, beside "Choose a PDF", are
**Create a document** and **Open a saved document**. The editor is
`@hufe921/canvas-editor` (MIT), a dependency of this package, loaded only when
a document is first opened. It draws real pages on canvases, so the paper, the
margins and the page breaks on screen are the print's.

- **The toolbar is laid out like Google Docs':** undo and redo, text style
  (Normal, Heading 1–4), font, font size in points (picked from a list of 8 to
  400, typed and sent with Enter, or − / +; a typed size not sent is dropped
  when the box is left). − and + go to the next size in the list
  (`nextFontSize`), so a press shows on large letters; a selection of mixed
  sizes grows or shrinks each piece from its own size instead,
  bold, italic, underline, strikethrough, text and highlight colour, clear
  formatting, alignment, line spacing, bulleted and numbered lists, a picture,
  a 3 × 3 table, a page break, zoom, and the **rulers** (a menu: off, mm, cm
  or inches; on by default, in cm; along the page's top and left edge, with a
  marker at each margin to drag — a dragged margin is read back into the
  margin boxes when the press ends). ⚠ The library's ruler counts in
  centimetres only, so its two canvases are painted over in the chosen unit
  after each of its draws (`document-rulers.ts`, marks from
  `editorRulerMarks`); the markers and their dragging stay the library's.
  The choice lasts while the editor is open and is not saved in the document. Tab moves to the next tab stop. A
  picture is resized by its handles and floated from the right-click menu
  (the library's, in English).
- ⚠ **The toolbar shows the style at the cursor, never the library's
  defaults.** On a press anywhere outside its pages, or when the window loses
  focus, the library sends its defaults (a style with no `type`) while the
  cursor stays put; that is ignored. Otherwise a list showed line spacing 1 on
  a paragraph at 1.5, and picking 1 was no change, so nothing was sent. The
  toolbar and the size menu carry the library's `editor-component` mark, so
  pressing them does not hide the cursor either.
- ⚠ **Every toolbar choice gives the keyboard back to the page**, where the
  cursor and the selection still are. Otherwise the next step is a click into
  the page, and that click moves the cursor and loses the selection and the
  style picked for the next words.
- **The page settings are in the settings column:** a built-in paper,
  portrait or landscape, four margins in mm (an inch by default), page numbers
  (off by default), **columns** (1, 2 or 3, a gap in mm, half an inch by
  default, and a line between them if wanted), and a **background picture**
  behind every page, covering it or fitted inside.
- **Columns are newspaper columns for the whole document:** the text runs down
  the first, then the next, then on to the next page. The library has no
  sections, so one page cannot mix one column and two. Each column must keep
  20 mm of text (`columns_too_narrow`), and a picture is fitted to a column. A
  file saved before columns existed opens as one column; the file's version
  did not change.
- **Fonts are the computer's.** None is downloaded, so the list is what a
  Windows computer has (`STUDIO_FONTS`).
- **Print, Printers and Download PDF are in the editor** (the PDF side's own
  output bar, with Copies) and act at once, without leaving it: the browser's
  print dialog, a paired printer, or the file. The pages are drawn at 300 dpi,
  each on a sheet of the document's own paper at exactly its size (no margin
  added), and each is recorded in the history under the document's name.
- **Pages per sheet, a page range and scaling are the browser's**: its print
  dialog has them (Print), as does any PDF reader for the downloaded file. A
  second way to print on the PDF screen was tried and taken out: a step that
  confused more than it gave. ⚠ A paired printer (Printers) gets every page.
- ⚠ **The pages are pictures in the PDF, not text.** The library has no PDF
  writer; 300 dpi prints as sharp as text, and the cost is a larger file, held
  in memory only.
- ⚠ **A document is kept only as a file**, saved with "Save to this computer"
  (`.kwdoc`, JSON with the pictures inside it) and opened again later. Nothing
  is uploaded or stored, as with every other file here. Close asks first when
  something was not saved. The document stays while Photos is open: the
  document side is hidden, not unmounted.
- **A saved file is anybody's**, so it is rebuilt on opening
  (`prepareDocumentFile`): a built-in paper's size comes from the studio, the
  margins must leave room for the text, and the background must be a picture
  held in the file, never a web address. The text and pictures inside are the
  editor's own data, which the studio does not read.

## A poster

On the Print screen's **Poster** side (#329): ONE photo across many sheets of
the same paper, trimmed and glued into one picture larger than any sheet.
`PosterStudio` (`react/components/poster-studio.tsx`), the domain in
`domain/poster.ts`, the drawing in `react/render/poster.ts`, the words in
`react/view/poster.ts`.

- **The poster is one big cell.** Each sheet carries its printable area; the
  sheets side by side, less an overlap at each seam, are the poster
  (`posterSize`: `columns × piece − (columns − 1) × overlap`). The photo is
  placed on that rectangle with the ordinary `StudioFrame`, always FREE
  (`posterFrame`), so it can fit with white paper around it, take a fine
  angle and hang past the edge. Each sheet is a WINDOW onto it
  (`posterTiles`, named A1, A2 … B1 … and printed in that order). ⚠ There is
  no per-sheet turn or mirror: the pieces would not join.
- **No second renderer.** A sheet is a layout sheet whose one cell is the
  whole poster, moved so the sheet's window lands on the printable area
  (`posterSheetSpec`), drawn by `drawSheet` with `clip` set to that area.
  ⚠ `clip` exists because a poster's cell at 300 dpi is past the browsers'
  canvas limits: `drawPhoto` draws only the part on the sheet, padded for the
  sharpness filter so the same strip prints the same on both neighbours
  (`clipTarget`). A layout passes no `clip` and draws as it always did.
- **The overlap** (10 mm by default, 0 to 50 mm, less than half a piece,
  `checkPosterSpec`): each sheet repeats a strip of the next. The covered
  strips are a sheet's RIGHT and BOTTOM ones (`overlapBands`); with **Sheet
  labels and glue lines** on (the default) the sheet's name and a dashed glue
  line go there, where the finished poster hides them. The last sheet, or
  strips under 4 mm, take the name small in the corner instead
  (`posterLabelPlace`).
- **The preview is the finished poster**, with the sheets' regions over it
  (press to select, drag to move the photo) and the overlap strips shaded.
  **Show sheets apart** draws each sheet as printed, margins and marks
  included, by the result's own `drawPosterSheet`. Rulers read the poster.
- **Fit and Fill.** A photo starts FITTED (all of it shows). While it is
  fitted, a change of rows, columns, paper, overlap, trim or a quarter turn
  fits it again (`PosterSheet.fitted`); any zoom lets go of that.
- **The Image group** says the photo's size on the finished poster and its
  dpi (`posterImageSize`, `effectiveDpi`). Under 150 dpi it warns, and ⚠
  never blocks printing (the operator, 2026-12-13).
- **Print only the selected sheets**, to redo one that jammed
  (`posterTilesToPrint`).
- **Limits:** at most 10 rows and 10 columns, and 50 sheets
  (`STUDIO_POSTER_SIDE_MAX`, `STUDIO_POSTER_SHEETS_MAX`, the same 50 pages a
  layout's result may have).
- **The keys are the Print screen's** (`posterKeyAction`): zoom, turn, reset,
  the arrows (a share of the poster), select every sheet, download, print,
  undo. Emptying, arranging and pages mean nothing here.
- **Recorded** in the history with kind `poster`, no layout id, the name
  "Poster 2 × 3" and the photo's file name. Nothing is saved: a poster is set
  up again each time.

## Rules worth knowing

- **Only the owner edits a shared layout.** Anybody else duplicates it; a
  holder of `studio:manage_all` may edit and delete it. Sharing and unsharing
  are the owner's alone.
- **A stale save is refused**, with `STUDIO_CONFLICT_MESSAGE`. Never merged.
- **A result is of the arrangement it was made from.** Change a photo, a frame,
  the copies or the calibration and the result is dropped.
- **Download is the main output.** The saved PDF printed at 100% is the size
  the layout says; the browser's own print dialog may rescale or ignore the
  page size.
- **The history never says "printed".** It records `downloaded` or
  `sent_to_print`; a browser cannot know paper came out.
- **A file name is personal data.** `fileNames` are capped, stripped of any
  folder path, and pruned.
- **Styles are done by libraries, loaded only when used** (#280). Fabric.js
  (its colour matrices, on plain canvas, never WebGL, never its editor) and
  stackblur-canvas (blur, and the blur sharpening subtracts) arrive by a
  dynamic import the first time a photo has a style or the Style panel opens
  (`loadStyleEngine`). The PDF waits for them; a styled photo is never
  printed plain (`drawPhoto` throws rather than do it). Fabric's own blur
  was tried first and rejected: about a second per 2 × 2 photo on plain
  canvas, half a minute for an A4. `test/photo-style.test.ts` runs the real
  libraries, so an upgrade that changes what is relied on fails there.
- `test/web-module.test.ts` fails if the web half touches browser storage, or
  reaches the network anywhere but the JSON API client.

## Processes

| Process | Does | Default | Limits |
|---|---|---|---|
| `studio.prune_logs` | deletes print history older than `logRetentionDays` | daily at 03:00, each workspace's own time | at most hourly; 2,000 workspaces pruned a run; 120 s |

Paused, old history stays until it runs again. It tells nobody and returns
counts only. Nothing is ever "too late" to prune.

## What it declares

| Key | Lets you |
|---|---|
| `studio:read` | open the studio; use your layouts, shared ones and presets; your own calibration profiles; write and read your own history |
| `studio:write` | create, edit, share, unshare, duplicate and delete your own layouts |
| `studio:manage_settings` | change the workspace's shortcut keys, for everybody |
| `studio:manage_all` (privileged) | edit and delete OTHER people's SHARED layouts; read everybody's history. No binding of its own — checked through `StudioAccessCheck` |

There is **no key that reads another person's private layout**.

- Limit `studio:layouts`: plan-sourced, counted **per person**, default 100.
- Role presets: `studio-user` (read, write), `studio-admin` (all four).
- Models: `StudioLayout`, `StudioCalibration`, `StudioLog`, `StudioSettings`
  (`prisma/studio.prisma`).
