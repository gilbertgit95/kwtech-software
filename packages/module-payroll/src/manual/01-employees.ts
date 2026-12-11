import { type ManualSection, md } from '@kwtech/module-kit';
import { PAYROLL_FEATURE } from '../feature-keys.js';

/**
 * Payroll's Employees tab (#311): who the workspace pays, and how.
 *
 * Words people see are quoted exactly as `employees-section.tsx` prints them;
 * change both together.
 */
export const PAYROLL_EMPLOYEES_SECTION: ManualSection = {
  id: 'employees',
  title: 'Employees',
  summary: 'The people this workspace pays, picked from the CRM, with their rate and how often they are paid.',
  tutorials: [
    {
      id: 'open-payroll',
      title: 'Open Payroll',
      features: [PAYROLL_FEATURE.view],
      screenshots: [
        {
          id: 'first-look',
          alt: 'Payroll on the Apps page of a new workspace: no employees yet, and a button to add them.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Payroll' } }],
        },
      ],
      body: md`
        Payroll is a sub-app: open the workspace's **Apps** page and choose **Payroll**. Along its top are
        **Pay runs**, **Employees**, **Summary** and, for whoever may finalize payroll, **Settings**.

        Everybody's pay is in here, so seeing Payroll at all takes a role that includes it. Each person's
        own payslips are on a page of their own: see [My payslips](/manual/payroll/my-payslips).

        ![Payroll before anybody is on it](shot:first-look)

        A new workspace has nobody on payroll yet, so Payroll starts by asking you to **Add employees**.
      `,
    },
    {
      id: 'add-an-employee',
      title: 'Add an employee',
      features: [PAYROLL_FEATURE.prepare],
      screenshots: [
        {
          id: 'dialog',
          alt: 'The Add employee form: who, position, paid by, rate, how often, first day and last day.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Payroll' } },
            { click: { role: 'button', name: 'Employees' } },
            { click: { role: 'button', name: 'Add employee' } },
          ],
          clip: { role: 'dialog', name: 'Add employee' },
        },
      ],
      body: md`
        Employees are people from your CRM, so a name and phone number are typed once, in one place.

        1. In Payroll, open **Employees** and choose **Add employee** (or **Add from the CRM** when the list
           is empty).
        2. Under **Who**, search the CRM by name, phone or e-mail and pick the person. Not in the CRM yet?
           Type their name and choose **Add**: they are added to the CRM in the same step.
        3. **Position** is optional and printed on payslips: Cashier, Barista and so on.
        4. Under **Paid by**, choose **Salary**, **Daily rate** or **Hourly rate**.
        5. Type the **Rate (₱)**: the amount for each pay period for a salary, for each day worked for a
           daily rate, or for each hour worked for an hourly rate.
        6. Choose **How often**: **Weekly**, **Twice a month** or **Monthly**.
        7. Set their **First day**. Leave **Last day** empty while they work here.
        8. Choose **Add employee**.

        ![The Add employee form](shot:dialog)

        **Common questions**

        - *The button is greyed out and says my plan's number of employees is reached.* Your plan pays a set
          number of people at once. People who were ended do not count, so end somebody who left, or ask the
          organization's owner about a bigger plan.
        - *It says the CRM cannot be reached.* Names show as they were saved, but nobody new can be added
          until the CRM answers again. Try again in a moment.
      `,
    },
    {
      id: 'repeating-lines',
      title: 'Add lines that repeat on every payslip',
      features: [PAYROLL_FEATURE.prepare],
      body: md`
        Some amounts are the same every pay: a government contribution, a loan payment, an allowance.
        Set them once and they go on each new payslip of that person.

        1. In **Employees**, choose the person.
        2. Under **Repeats on every payslip**, choose **Takes** (a deduction) or **Adds** (an addition).
        3. Type the line's name, such as SSS or rice allowance, and the amount in pesos.
        4. Choose **Add**.

        To stop one, choose the **×** beside it. Payslips already made keep what they had; only new ones
        change.
      `,
    },
    {
      id: 'change-or-end-an-employee',
      title: "Change someone's pay, or end their employment",
      features: [PAYROLL_FEATURE.prepare],
      body: md`
        1. In **Employees**, choose the person.
        2. Change their **Position**, **Paid by**, **Rate (₱)** or **How often**, or set their **Last day**.
        3. Choose **Save**.

        Their name and contact details live in the CRM: change them there.

        - A new rate is used by new runs. A draft run already started keeps the old rate until somebody
          chooses **Refresh rates** on it (see [Pay runs](/manual/payroll/pay-runs)).
        - Changing **How often** starts after the days already on a run, so nobody is paid twice for a day.
        - Somebody with a **Last day** stays in the list, marked, because their payslips stay. People who
          were ended are hidden: choose **Show … people who were ended** to see them again.
      `,
    },
  ],
};
