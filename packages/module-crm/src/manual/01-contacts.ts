import { type ManualSection, md } from '@kwtech/module-kit';
import { CRM_FEATURE } from '../feature-keys.js';

/**
 * CRM → Contacts: the people the organization deals with, their details,
 * and what someone who manages the CRM can do to a contact (#311).
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`crm-app.tsx`, `components/forms.tsx`, `components/records.tsx`,
 * `components/details.tsx`, `components/duplicates.tsx`,
 * `components/account-link.tsx`); change both together.
 */
export const CRM_CONTACTS_SECTION: ManualSection = {
  id: 'contacts',
  title: 'Contacts',
  summary: 'Finding and adding people, their phones, e-mails and addresses, and keeping the list tidy.',
  tutorials: [
    {
      id: 'open-the-crm',
      title: 'Open the CRM and find someone',
      features: [CRM_FEATURE.use],
      screenshots: [
        {
          id: 'list',
          alt: 'The CRM on the Apps page: the three lists, the search box and an empty Contacts list.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'CRM' } }],
        },
      ],
      body: md`
        The CRM holds your **organization's** contacts and companies. Every workspace of the
        organization shares the same list, so a customer added at one branch is found at all of them.
        The point of sale, bookings, loans and deliveries pick people from here.

        1. Open the **Apps** page of your workspace and choose the **CRM** tab.
        2. Choose a list: **Company contacts**, **Contacts** or **Companies**.
        3. Type in **Search name, company, phone or e-mail**. The list narrows as you type.
        4. Choose a name to open that record beside the list. On a narrow screen it opens on its own;
           **Back to the list** returns.

        ![The CRM with its lists and search box](shot:list)

        Each contact in the list shows the companies they work at, or **Personal** when they are
        not under a company.

        **Common questions**

        - *It says "Not live: other people's changes show when you reload."* The app lost its live
          connection. What you see is still right as of when it loaded; reload the page to catch up.
        - *Someone I added is missing.* They may be archived. Tick **Show the archive instead** to look
          there.
      `,
    },
    {
      id: 'add-a-contact',
      title: 'Add a contact',
      features: [CRM_FEATURE.use],
      screenshots: [
        {
          id: 'form',
          alt: 'The Add a contact form, with Name, Nickname, Company, the phone and e-mail lines, Country, Birthday and Note.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'CRM' } }, { click: { role: 'button', name: 'Add contact' } }],
        },
      ],
      body: md`
        1. On the **Contacts** list, choose **Add contact**. If you had typed a name, phone or e-mail in
           the search box, the form starts with it filled in.
        2. Type the **Name**. It is the only thing needed.
        3. Fill in whatever else you know: **Nickname (optional)**, **Country**,
           **Birthday (optional)** (the year can be left out) and **Note (optional)**.
        4. Under **Phones, e-mails and addresses**, type a **Mobile** number and an **E-mail**, or leave
           them empty. See [Phones, e-mails and addresses](#phones-e-mails-and-addresses) for more lines.
        5. Is the person at a company? Choose **At a company…**, find the company, and give their
           **Title at the company (optional)**. Otherwise they are added as **Personal — not under a
           company.**
        6. Choose **Add contact**.

        ![The Add a contact form](shot:form)

        As you type the name and phone, **Possible duplicates** shows people already in the CRM who
        look the same. If it is the same person, choose **Open this one** instead of adding them twice.
        Two people can share a name, so adding is never blocked.

        **Common questions**

        - *What is "How to pick them" on a contact's page?* It shows how the other apps offer this
          person when somebody picks a customer, borrower or supplier: once as themselves, and once
          for each company they work at.
      `,
    },
    {
      id: 'phones-e-mails-and-addresses',
      title: 'Add phones, e-mails and addresses',
      features: [CRM_FEATURE.use],
      body: md`
        A contact, and a company, can have as many phones, e-mails, addresses and messaging accounts
        as you need.

        **While adding a record**, under **Phones, e-mails and addresses**:

        1. Choose **Mobile**, **E-mail**, **Telephone**, **Address** or **Website** to add a line of
           that kind, or pick an account from **+ Messaging…** (Facebook, Messenger, Instagram,
           WhatsApp, Viber or Telegram).
        2. Type the number or address. A **Label** such as "Home" or "Shop" is optional.
        3. Choose the star to make a line the main one of its kind. The cross removes a line.

        **On a saved record**, choose **Add a phone, e-mail or address**, pick the kind, type it and
        choose **Add**.

        A phone number, e-mail or website on a record can be tapped to call, write or open it.

        **Common questions**

        - *Details under a company name?* A contact's details at a company are kept apart from their
          personal ones. With none there, their personal ones are used for that company.
      `,
    },
    {
      id: 'edit-a-contact',
      title: 'Change a contact',
      features: [CRM_FEATURE.manage],
      body: md`
        1. Open the contact and choose **Edit**.
        2. Change the **Name**, **Nickname**, **Country**, **Birthday** or **Note**.
        3. Choose **Save**.

        A new name shows at once wherever the contact is used: receipts, loans, bookings. The old one
        is kept under **Name history**.

        To change or remove one phone, e-mail or address, use the pencil or the archive button beside
        it. An archived detail is listed under **Show archived**, where **Restore** brings it back.
      `,
    },
    {
      id: 'archive-a-contact',
      title: 'Archive or restore a contact',
      features: [CRM_FEATURE.manage],
      body: md`
        Nothing in the CRM is deleted. A contact you no longer deal with is **archived** instead.

        1. Open the contact and choose **Archive**.
        2. Confirm with **Archive**.

        They stop being offered when somebody picks a customer, borrower or supplier. Every order, loan
        and booking that already names them keeps showing them.

        **To restore:** tick **Show the archive instead**, open the contact, and choose **Restore**.
      `,
    },
    {
      id: 'merge-duplicates',
      title: 'Merge two records of the same person',
      features: [CRM_FEATURE.manage],
      body: md`
        When one person was added twice, merge the two into the one to keep.

        1. Open the contact to keep. Under **Possible duplicates**, the CRM lists people who look the
           same.
        2. Choose **Merge into this one** beside the duplicate.
        3. Read what will happen and choose **Merge**.

        The other contact's phones, e-mails, addresses and companies move to the one you kept, and
        every order, loan, investor, booking and delivery that named them now names the kept contact.
        The other contact is archived. **A merge cannot be undone.**

        **Common questions**

        - *It says "A merge is not finished".* One of the apps could not move its records yet. Choose
          **Finish merging** to try again.
      `,
    },
    {
      id: 'see-the-changes',
      title: 'See what was changed',
      features: [CRM_FEATURE.manage],
      body: md`
        Open a contact or a company and choose **Changes**. The list under it shows what was added,
        changed or archived on that record. Choose **Changes** again to hide it.
      `,
    },
    {
      id: 'link-an-account',
      title: 'Link a contact to their account',
      features: [CRM_FEATURE.linkMembers],
      body: md`
        Somebody in the CRM may also be a member of your organization with an account of their own,
        an employee for example. Linking the two lets the apps show them their own records, such as
        their payslips.

        1. Open the contact. Under **Linked account** choose **Link account**.
        2. Search for the member by name or e-mail and choose them.

        They are told. To undo it, choose **Unlink** and confirm. Payslips already given to them stay
        theirs.

        **Common questions**

        - *It says "No longer a member".* The person left the organization. The link is kept so
          their history still says who they were, but it gives them nothing.
      `,
    },
  ],
};
