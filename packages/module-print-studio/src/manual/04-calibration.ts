import { type ManualSection, md } from '@kwtech/module-kit';
import { STUDIO_FEATURE } from '../feature-keys.js';

/** The Print studio's Calibration tab (#311). Words as `calibration-section.tsx` prints them. */
export const STUDIO_CALIBRATION_SECTION: ManualSection = {
  id: 'calibration',
  title: 'Calibration',
  summary: 'Making up for a printer that prints slightly too large, too small or off to one side.',
  tutorials: [
    {
      id: 'calibrate-a-printer',
      title: 'Calibrate a printer',
      features: [STUDIO_FEATURE.read],
      screenshots: [
        {
          id: 'tab',
          alt: 'The Calibration tab: the ruler page to print, and the calibration profiles.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Print Studio' } }, { click: { role: 'button', name: 'Calibration' } }],
        },
      ],
      body: md`
        Only needed if your prints come out slightly off. Without a profile the studio prints as drawn, which
        is right for a printer that prints at exactly 100%.

        1. In Print Studio, open **Calibration**.
        2. Choose the paper, then **Download the ruler page** or **Print it**. Print it on the printer and
           paper you want to check, at 100% ("actual size"). It has two lines of a known length.
        3. Measure both lines with a ruler.
        4. Choose **New profile**. Give it a **Name** (the printer and the paper), type what **The line
           across measured (mm)** and **The line down measured (mm)**, and, if the print sits off to one
           side, **Move everything right (mm)** or **Move everything down (mm)**. A minus moves it left or
           up.
        5. Choose **Save profile**.

        When you print, choose the profile under **Calibration**, just above the print buttons. The studio
        makes up the difference for that printer.

        **Common questions**

        - *It says the measurement is more than 10% off.* The page was probably printed at "fit to page".
          Print it again at actual size.
      `,
    },
  ],
};
