/**
 * The part of Paged.js the manual's PDF uses (#308). The package ships no
 * types; this declares only what `manual-paged.tsx` calls, so a change in
 * the library's surface shows up there.
 */
declare module 'pagedjs' {
  export class Previewer {
    /**
     * Lays `content` out on pages inside `renderTo`. `stylesheets` are URLs,
     * or `{ [baseUrl]: cssText }` objects, read for `@page` rules.
     */
    preview(
      content: Node,
      stylesheets: readonly (string | Record<string, string>)[],
      renderTo: HTMLElement,
    ): Promise<{ total: number }>;
  }
}
