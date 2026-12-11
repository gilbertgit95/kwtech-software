/**
 * The manual on paper (#308): A4 portrait, a page number at the foot, the
 * chapter's name at the head, each chapter on a new page, and the contents'
 * page numbers filled in by Paged.js (`target-counter`).
 *
 * Handed to Paged.js as text rather than put in a stylesheet: Paged.js only
 * understands `@page` margin boxes, `string-set` and `target-counter` in
 * the sheets it is given, and giving it ONLY this one keeps it from re-reading
 * (and re-fetching) every stylesheet of the app.
 *
 * ⚠ Always dark ink on white, whatever theme the screen is in: the app's
 * colours are theme tokens that turn light-on-dark in the dark theme, which
 * would print as white text on white paper. Hence the `!important`s below,
 * scoped to the printed pages only.
 */
export const MANUAL_PRINT_CSS = `
@page {
  size: A4;
  margin: 20mm 18mm 22mm 18mm;
  @top-left { content: string(chapter); font-size: 8.5pt; color: #6b7280; }
  @top-right { content: string(brand); font-size: 8.5pt; color: #6b7280; }
  @bottom-center { content: counter(page); font-size: 9pt; color: #374151; }
}
@page :first {
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-center { content: none; }
}
@page contents {
  @top-left { content: "Contents"; }
}

.mp-brand { string-set: brand content(text); }
.mp-chapter-title { string-set: chapter content(text); }

.mp-cover { break-after: page; height: 240mm; display: flex; flex-direction: column; justify-content: center; }
.mp-contents { page: contents; break-after: page; }
.mp-chapter { break-before: page; }
.mp-section { break-before: auto; }
.mp-tutorial h2, .mp-section h2, .mp-chapter-title { break-after: avoid; }
.mp-tutorial img { break-inside: avoid; max-height: 120mm; width: auto; max-width: 100%; }
.mp-tutorial li, .mp-tutorial tr { break-inside: avoid; }

.mp-contents a.mp-toc-link::after {
  content: target-counter(attr(href url), page);
  float: right;
  font-variant-numeric: tabular-nums;
}

.pagedjs_pages, .pagedjs_pages * {
  color: #111827 !important;
  border-color: #d1d5db !important;
  background-color: transparent !important;
}
.pagedjs_pages a { color: #1d4ed8 !important; text-decoration: none !important; }
.pagedjs_pages .mp-contents a { color: #111827 !important; }
.pagedjs_pages .mp-muted, .pagedjs_pages .mp-muted * { color: #4b5563 !important; }
.pagedjs_pages code, .pagedjs_pages pre { background-color: #f3f4f6 !important; }
.pagedjs_pages blockquote { background-color: #f9fafb !important; border-color: #9ca3af !important; }
.pagedjs_pages .pagedjs_margin-content { color: #6b7280 !important; }
`;

/**
 * The page boxes on SCREEN, before the print dialog: white sheets on a grey
 * desk, so the preview reads as paper. Ordinary CSS, not given to Paged.js,
 * and `@media screen` so none of it reaches the printer.
 */
export const MANUAL_PREVIEW_CSS = `
@media screen {
  .mp-desk { padding: 72px 0 32px; }
  /* Grey only once there are sheets on it: the fallback (unpaginated) text is in the theme's own colours. */
  .mp-desk:has(.pagedjs_pages) { background: #e5e7eb; min-height: 100dvh; }
  .mp-desk .pagedjs_pages { display: flex; flex-direction: column; align-items: center; gap: 16px; }
  .mp-desk .pagedjs_page { background: #fff !important; box-shadow: 0 1px 4px rgb(0 0 0 / 0.2); }
}
@media print {
  .mp-toolbar { display: none !important; }
  .mp-desk { padding: 0; background: none; min-height: 0; }
  html, body { background: #fff !important; margin: 0 !important; }
  /*
   * ⚠ No blank page at the end. The pages measure a fraction of a pixel over
   * their 297 mm each (7 pages came to 7858 px), and that sliver printed as an
   * empty eighth sheet.
   */
  .pagedjs_page:last-of-type { break-after: avoid !important; margin-bottom: -2px !important; }
}
`;
