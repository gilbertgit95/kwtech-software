import { type ManualSection, md } from '@kwtech/module-kit';
import { STUDIO_FEATURE } from '../feature-keys.js';

/**
 * The Print studio's Print tab (#311): photos in a layout, one photo as a poster (#329), a PDF as whole
 * pages, and a document written here.
 *
 * ⚠ Sending to one of the workspace's printers is module-print's key
 * (`print:send`), explained in ITS section, which the app appends to this
 * chapter. Here the Printers button is only pointed at.
 *
 * Words are quoted as `print-section.tsx`, `photo-studio.tsx`, `poster-studio.tsx`,
 * `output-bar.tsx`, `document-studio.tsx` and `document-editor.tsx` print them.
 */
export const STUDIO_PRINT_SECTION: ManualSection = {
  id: 'print',
  title: 'Print',
  summary:
    'Photos placed at exact sizes on a sheet, one photo as a poster across several sheets, a PDF printed as whole pages, or a document written here.',
  tutorials: [
    {
      id: 'print-photos',
      title: 'Print photos at exact sizes',
      features: [STUDIO_FEATURE.read],
      screenshots: [
        {
          id: 'gallery',
          alt: 'The Print tab: Choose a layout, with the ready-made layouts drawn to scale.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Print Studio' } }],
        },
      ],
      body: md`
        Your photos stay on this computer: nothing is uploaded or saved. Closing or reloading the page clears
        them, so download or print before you leave.

        1. Open the workspace's **Apps** page and choose **Print Studio**. It opens on **Print**, with
           **Photos** chosen.
        2. Under **Choose a layout**, pick the sheet your photos will go on: **Your layouts**, the ones
           **Shared with the workspace**, or a **Ready-made** one. Each is drawn to scale, with its cell
           sizes under it.
        3. Choose **Add photos**, or drop photos onto it. They are placed in the cells for you.
        4. Under **How photos fill the cells**, choose **One each**, **Same photo** or **Per page**. Or drag
           a photo onto any cell, or use **Place** on a photo to fill the empty cells from there.
        5. Press a photo on the sheet to zoom, turn or straighten it; its options appear on the right. Drag
           it to move it. Drag across the paper to select several.
        6. Check **Paper for this print** and the number of **Copies**.
        7. Choose **Download PDF**, or **Print** to open the browser's print window. To send it to one of
           the workspace's printers, choose **Printers** (see
           [Printers](/manual/print-studio/printers#print-from-the-studio)).

        ![Choosing a layout](shot:gallery)

        **Common questions**

        - *The prints come out a little too big or too small.* Print at 100% ("actual size"), never "fit to
          page". Still off? Make a [calibration profile](/manual/print-studio/calibration) for that printer.
        - *It warns that somebody else made this layout.* Its margins were set for their printer and may not
          suit yours. Check one print before printing many.
        - *How do I begin again?* **Start over** clears the photos. Not downloaded yet? It offers
          **Download first**.
      `,
    },
    {
      id: 'one-time-layout',
      title: 'Make a layout for one print',
      features: [STUDIO_FEATURE.read],
      body: md`
        No layout fits this job? Draw one for this print only. Nothing is saved.

        1. On **Print**, under **Choose a layout**, choose **One-time layout**.
        2. Add cells: under **Add cells**, press a size to add it, or drag it onto the sheet. **Your own size**
           takes any width and height, and **Equal grid** divides the whole sheet into cells of one size.
        3. Choose **Use for this print**, then add your photos as usual.

        Already adding photos and a cell is not quite right? **Edit cells** changes the cells for this print
        only and keeps your photos; the saved layout stays as it was. **Change layout** picks another one and
        starts over.

        To keep a layout for next time, make it on [Layouts](/manual/print-studio/layouts) instead.
      `,
    },
    {
      id: 'print-a-poster',
      title: 'Print one photo as a poster',
      features: [STUDIO_FEATURE.read],
      screenshots: [
        {
          id: 'poster',
          alt: 'The Poster side: the paper, the division into rows and columns with the overlap, and the photo to choose.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Print Studio' } }, { click: { role: 'button', name: 'Poster' } }],
        },
      ],
      body: md`
        One photo printed across several sheets, then trimmed and glued into a picture bigger than any
        sheet. The photo stays on this computer.

        1. On **Print**, choose **Poster**.
        2. Under **Paper**, pick the paper every sheet is printed on, which way round, and the margins your
           printer leaves. Each sheet carries what is inside the margins.
        3. Under **Division**, set the **Rows** and **Columns**. **Finished poster** says how big it will be
           once glued, for example "58 × 56.4 cm on 6 sheets of A4".
        4. Choose **Choose a photo**, or drop one on the panel. It starts whole on the poster.
        5. The picture in the middle is the finished poster, with the sheets marked on it (A1, A2 …). Drag the
           photo to move it. On the right, under **Image**, zoom, turn and straighten it, and choose **Fit**
           (all of the photo shows) or **Fill** (the poster is covered edge to edge). Flip, brightness, styles
           and trim are under it. **On the finished poster** says how big the photo prints and how sharp.
        6. Choose **Download PDF**, **Print** or **Printers**, as for photos. The sheets come out in order:
           A1, A2 … then B1 ….

        ![Making a poster](shot:poster)

        **Putting it together**

        Each sheet repeats a strip of the next one, the **Overlap** (10 mm unless you change it). With
        **Sheet labels and glue lines** on, each sheet's name and a dashed line are printed on the strips the
        next sheets cover. Lay the sheets out by their names. Cut the margin off the next sheet, inside its
        repeated strip, lay it over the dashed line so the picture matches, and glue. Being a millimetre off
        does not show.

        **Common questions**

        - *It warns that the photo may look soft.* The photo has few pixels for that size. It still prints:
          a poster is usually seen from further away. For a sharper result use a larger photo or fewer sheets.
        - *One sheet came out wrong.* Press that sheet on the poster, tick **Print only the selected sheets**
          and print again.
        - *What will I get from the printer?* **Show sheets apart** shows each sheet as it comes out,
          margins and all. **Show poster** goes back.
      `,
    },
    {
      id: 'print-a-pdf',
      title: 'Print a PDF',
      features: [STUDIO_FEATURE.read],
      screenshots: [
        {
          id: 'document',
          alt: 'The PDF document side: Print a document, with Choose a PDF, Create a document and Open a saved document.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Print Studio' } },
            { click: { role: 'button', name: 'PDF document' } },
          ],
        },
      ],
      body: md`
        A PDF prints as whole pages. It never goes into a layout's cells, and it stays on this computer.

        1. On **Print**, choose **PDF document**.
        2. Choose **Choose a PDF** and pick the file. A Word document needs saving as a PDF first.
        3. Set the paper, then:
           - **Pages on each sheet**: 1, or more to fit several pages on one sheet.
           - **Size on the paper**: **Fit the whole page**, **Fill the paper (edges may be cut)** or
             **Actual size**.
           - **Which pages**: leave it empty for all of them, or type pages and ranges, like 1-3, 5, 8-.
        4. Choose **Download PDF**, **Print** or **Printers**, as for photos.

        ![Printing a document](shot:document)

        **Close** puts the PDF away and goes back to the first screen.
      `,
    },
    {
      id: 'write-a-document',
      title: 'Write a document and print it',
      features: [STUDIO_FEATURE.read],
      body: md`
        A letter, a notice or a form, written here on the paper you choose.

        1. On **Print**, choose **PDF document**, then **Create a document**.
        2. Type in the page. The toolbar has the text style, font and size, **Bold**, **Italic**, colours,
           alignment, lists, **Insert a picture**, **Insert a table (3 × 3)** and **Page break**.
        3. On the left, under **Page**, set the paper, the **Columns** and the **Margins (mm)**. Under
           **Background picture**, **Choose a picture** puts one behind every page.
        4. Under **Document**, give it a **Name** and choose **Save to this computer**. It is saved as a
           \`.kwdoc\` file, which only the print studio opens.
        5. Print it with **Download PDF**, **Print** or **Printers**.

        To work on it again later, choose **Open a saved document** on the **PDF document** side and pick the
        \`.kwdoc\` file.

        The document is not kept anywhere but that file. Close it without saving and the app asks first:
        **Save and close** keeps it.
      `,
    },
  ],
};
