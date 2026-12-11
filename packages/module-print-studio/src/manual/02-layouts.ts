import { type ManualSection, md } from '@kwtech/module-kit';
import { STUDIO_FEATURE } from '../feature-keys.js';

/**
 * The Print studio's Layouts tab (#311): making, keeping and sharing layouts.
 * Words as `layouts-section.tsx` and `layout-editor.tsx` print them.
 */
export const STUDIO_LAYOUTS_SECTION: ManualSection = {
  id: 'layouts',
  title: 'Layouts',
  summary: 'Your own layouts of cells on paper, the ones shared with the workspace, and the ready-made ones.',
  tutorials: [
    {
      id: 'make-a-layout',
      title: 'Make a layout',
      features: [STUDIO_FEATURE.write],
      screenshots: [
        {
          id: 'tab',
          alt: 'The Layouts tab: My layouts, with New layout, and the ready-made layouts below.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Print Studio' } }, { click: { role: 'button', name: 'Layouts' } }],
        },
      ],
      body: md`
        A layout is a sheet of paper with cells on it, each cell the exact size a photo is printed at.

        1. In Print Studio, open **Layouts** and choose **New layout**. Or start from a ready-made one with
           **Copy and edit**.
        2. Under **Paper**, choose the paper, its way round and its margins.
        3. Under **Add cells**, press a size to add it, or drag it onto the sheet. **How many at a time**
           adds a block of cells **Across** and **Down** in one press. **Your own size** takes any width and
           height; **Equal grid** divides the whole sheet.
        4. Press a cell to change its **Width**, **Height**, **Left** and **Top**, or to **Copy**, **Turn** or
           **Remove** it. Drag across the sheet to select several, and drag or use the arrow keys to move them.
        5. **Add text** puts words on the sheet, such as a name or a date.
        6. Type a **Layout name**, and a tag if you like: layouts with the same tag are shelved together.
        7. Under **Who can use it**, choose **Only me** or **Everyone here**.
        8. Choose **Save layout**.

        ![The Layouts tab](shot:tab)

        If the layout cannot be saved yet, a line above the button says why: two cells overlap, a cell
        reaches outside the printable area, and so on.
      `,
    },
    {
      id: 'manage-your-layouts',
      title: 'Use, change, share or delete your layouts',
      features: [STUDIO_FEATURE.write],
      body: md`
        Under **My layouts**, each layout is marked **Private** or **Shared**.

        - **Use** opens it on **Print**, ready for photos.
        - **Edit** opens it in the editor.
        - Its menu has **Duplicate**, **Share with the workspace** (or **Make private**) and **Delete**.

        Under **Shared with the workspace**, **Copy to mine** makes your own copy to change.

        Your plan sets how many layouts one person may keep, private and shared together.
      `,
    },
    {
      id: 'manage-shared-layouts',
      title: "Change or delete somebody else's shared layout",
      features: [STUDIO_FEATURE.manageAll],
      body: md`
        Whoever manages the studio for the workspace can tidy the shared shelf.

        1. Open **Layouts**. Under **Shared with the workspace**, open a layout's menu.
        2. Choose **Edit** to change it, or **Delete** to remove it.

        Private layouts stay private: nobody else sees them, whatever their role.
      `,
    },
  ],
};
