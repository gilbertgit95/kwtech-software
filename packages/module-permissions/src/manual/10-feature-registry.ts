import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Features: the list of every right a role can give, and the
 * tools that draft a new or changed one (#311).
 *
 * Said plainly in every tutorial: features are declared in the app's code and
 * mirrored into the database, so New, Import and Edit only DRAFT an entry to
 * hand to a developer, and Delete is undone by the next sync. A reader who
 * expects these screens to change the app would otherwise be misled.
 *
 * Words people see are quoted exactly as `features-page.tsx`,
 * `feature-new-page.tsx`, `feature-edit-page.tsx`, `feature-form.tsx`,
 * `feature-import-page.tsx` and `registry-output.tsx` print them; change both
 * together.
 */
export const PERMISSIONS_FEATURE_REGISTRY_SECTION: ManualSection = {
  id: 'feature-registry',
  title: 'Features',
  summary: 'For the platform’s staff: every right a role can give, where each is checked, and drafting new ones.',
  tutorials: [
    {
      id: 'see-features',
      title: 'See every feature',
      features: [FEATURE.featuresRead],
      body: md`
        A **feature** is one right a role can give: "send a chat message", "close the day's books". Every
        one is listed here.

        1. Open **Features** under **Administration** in the side bar.
        2. Each row shows the **Feature**, its **Key**, its **Level**, the **Module** it belongs to, where it
           is **Enforced at**, its **Tags**, and whether **You** hold it (**Held**).
        3. Narrow the list with the search box and the **Module**, **Level** and **Tags** filters, or
           **Privileged only** and **Not enforced**. **Clear** removes the filters.

        **Privileged** marks a right that cannot be undone or is closely audited, so it is not given by
        habit. **Not enforced anywhere** marks a key nothing checks yet.

        This page is read-only: features are defined in the app's code and copied into the database each
        time the app is updated.
      `,
    },
    {
      id: 'draft-a-feature',
      title: 'Draft a new feature',
      features: [FEATURE.featuresCreate],
      body: md`
        1. On **Features**, choose **New**.
        2. Fill in the **Key** (\`area:action\`), the **Module**, the **Level**, the **Label**, the
           **Description**, and tick **Privileged** if it applies.
        3. Choose **Validate**.

        A valid draft is shown as code under **Add this to the registry**, with **Copy**. Hand it to a
        developer: a feature only becomes real when it is added to the code.
      `,
    },
    {
      id: 'import-features',
      title: 'Draft many features from a spreadsheet',
      features: [FEATURE.featuresImport],
      body: md`
        1. On **Features**, choose **Import**.
        2. Open a \`.csv\`, \`.tsv\` or \`.xlsx\` file with a header row. **Download template** gives one
           with the right columns.
        3. Correct the rows in the grid. Cells with a problem are outlined; **Add row** adds one by hand
           and **Clear all** starts again.
        4. Choose **Save with validation**.

        As with **New**, the result is code to hand to a developer. Nothing in the app changes.
      `,
    },
    {
      id: 'edit-a-feature',
      title: 'Draft a change to a feature',
      features: [FEATURE.featuresUpdate],
      body: md`
        1. On **Features**, select one feature and choose **Edit** (or double-click it).
        2. Change its definition. The key cannot change.
        3. Choose **Validate changes**.

        The result, under **Replace the existing entry with this**, is code to hand to a developer.
      `,
    },
    {
      id: 'delete-a-feature',
      title: 'Retire a feature',
      features: [FEATURE.featuresDelete],
      body: md`
        Select features on **Features** and choose **Delete**: the dialog explains that a feature defined
        in code comes back the next time the app is updated. To retire one for good, a developer removes
        it from the code; it is then marked as retired rather than deleted, so the roles that held it and
        their history stay readable.
      `,
    },
  ],
};
