# Changelog

kwtech, one version for the API, the web app, the print agent and every module (#204).

## 0.16.0 (2027-01-02)

### New

- The print agent on each printing computer now updates itself to the server's version every night and after sign-in, so after updating the server there is nothing to do on the printing computers (install the print agent once more with this version to turn it on). Updating a server whose shop was not set up yet no longer fails and goes back.

## 0.15.0 (2027-01-02)

### New

- Moving a shop to a new computer is now part of the installer: give it the shop's backup from the Backups page and the old computer's certificate, and the new one starts with the shop's data and every phone keeps working, with no setting up again. `kwtech restore` and `kwtech restore-certificate` do the same on an install that is already running. When the server computer gets a new address, `kwtech address <new address>` moves the app to it, and phones keep trusting it.

## 0.14.1 (2027-01-02)

### Fixed

- Downloading a backup from the Backups page works again on installed copies of the app; it used to open a "404: This page could not be found" page.

## 0.14.0 (2026-12-13)

### New

- Print Studio can print one photo as a poster: choose **Poster** on the Print tab, pick the paper and how many rows and columns, and the photo is split across the sheets with an overlap to glue, each sheet labelled (A1, A2 …) so they go together in order.

## 0.13.1 (2026-12-11)

### Fixed

- Notification settings no longer say alerts stay until you close them: every pop-up closes by itself after a few seconds, and the hint now says so.
- A workspace's Members page shows **Remove** to the people allowed to remove members, not to those who may only add them.

## 0.13.0 (2026-12-11)

### New

- Each step-by-step guide in the user manual now says who can use it: which roles have it by default, which plans include it, and who to ask when it is missing. Each chapter also shows how many of a thing each plan allows. These notes come from the app itself, so they stay correct when roles or plans change.
- The user manual now covers the whole app: Administration, Chat and notifications, and a chapter for every sub-app (Queue, Point of sale, Stock, Books, CRM, Booking, Tasks, Notes, Files, Payroll and Print Studio with its printers), each with screenshots.
- There is now a user manual at /manual, readable without signing in: a book-style table of contents, search, and a first chapter, Getting started. Open it from your account menu (on computers and phones) or with the book button beside the theme switcher on the sign-in pages; it opens in a new tab. The chapters for each app follow.
- The user manual can be saved as a PDF on A4 paper, whole or one chapter at a time: choose Download PDF, and in the print window pick "Save as PDF". It has a cover, a contents page with page numbers, and each chapter starts on a new page; it always prints dark text on white, whatever the screen's theme.
- The user manual now has screenshots of the real screens, starting with Getting started: the sign-in page, the account menu, the Security page, the Apps page and the appearance menu.

## 0.12.0 (2026-12-07)

### New

- The print agent can now print from a Linux computer: it lists the printers set up in Linux's print system (CUPS), of any brand, with their papers, paper types and qualities, prints photos and documents at their exact size, and sends receipts to receipt printers on USB.

## 0.11.1 (2026-12-07)

### Fixed

- CRM, Files and Payroll now use the full width of their tab or grid cell, like the other apps, instead of a narrow column in the middle.

## 0.11.0 (2026-12-06)

### New

- kwtech can now be installed on a Linux PC (Ubuntu 22.04, 24.04 or 26.04, or Debian 12 or 13): `linux/prepare-linux.sh` installs Docker and gets the PC ready, then `install.sh` installs the app as on any other computer.
- kwtech can now be installed on Windows 10 (version 22H2), older Windows 11 and Windows Server 2022 or 2025: there the installer has Windows pass the app's ports on, and keeps that working after every restart.

### Fixed

- On an installed copy, the sign-in limit now counts each phone or computer on its own, so one person mistyping their password no longer blocks sign-in for everyone else in the shop for a minute.

## 0.10.0 (2026-12-06)

### New

- The organization's owner and admins can now link a CRM contact to the member's account, from the contact's page, so the apps can show that person their own records, such as their payslips. The member is told when their account is linked or unlinked, and someone who leaves the organization keeps the link but no longer sees anything through it.
- A new Payroll app (Pro and Custom plans): add your staff from the CRM, say whether each is paid a salary, a daily or an hourly rate, weekly, twice a month or monthly, then prepare a run step by step — days and hours, additions and deductions, review — and finalize it. A finalized run can be reopened before it is paid, or corrected, which voids it and makes a fixed copy.
- Staff can now see and print their own payslips on a new "My payslips" page, from every branch of the organization, on every plan. When a payroll run is paid, each person on it gets a notification that their payslip is ready, without the amount.
- Payroll runs can now be marked paid, from cash, an e-wallet or the bank, and the run's total net pay is recorded in the books as one payroll expense, so cash on hand and profit stay right. If the books miss it, the run says so and "Post to books" records it later. Voiding a paid run undoes its books entry too, unless profit was already shared for that day.
- Payroll can now print payslips, one per page or one person at a time, with earnings and deductions side by side and net pay in large type. A draft prints marked DRAFT so you can check it on paper first. A new Summary tab adds up payroll for this month, last month, this year, last year or any range you choose, by person and by run, and exports it to CSV.

## 0.9.0 (2026-12-04)

### New

- Print Studio can give a photo a style — black and white, sepia, vintage, warm, cool and more — at any strength, and make it softer or sharper, with the printed PDF matching the screen.

## 0.8.0 (2026-12-04)

### New

- Print studio: a cell can now have an inner border, a band of colour between its edge and its photo like the white edge of an instant photo, with its own width for each side, a colour and a style (solid, dashed, dotted or double).

## 0.7.0 (2026-12-02)

### New

- On a desktop, the Apps page has a full screen button (or press F): your apps fill the whole screen with the menus around them hidden, and Esc brings them back.

### Fixed

- The point of sale's Sell screen no longer draws its panels over each other in a small space on the Apps page: it scrolls instead, so Pay and Hold are always reachable.

## 0.6.0 (2026-12-01)

### New

- The CRM keeps a country for contacts and companies, chosen from a searchable list (existing records are set to the Philippines); companies also keep an org number and TIN, contacts a nickname and birthday, and any record a website. Companies with the same name in different countries are no longer flagged as duplicates, and a title can be set when linking someone to a company.

## 0.5.0 (2026-12-01)

### New

- Staff can pick a booking's customer from the CRM, or link a request from the public page to the right person while confirming it (with matches by phone or e-mail suggested); the public page itself never sees the CRM, and a renamed customer shows the new name on the desk at once.
- The books pick investors and borrowers from the CRM, personally or at their company: existing investors and borrowers are moved into the CRM on update, a renamed person shows the new name in the books at once, and a borrower's loans add up by person rather than by spelling.
- People who manage the CRM can merge two contacts that are the same person: their phones, e-mails and companies come together, and every order, loan, investor, booking and delivery that named either one now names the one kept.
- New CRM app: one list of the organization's contacts and companies, shared by every workspace — who works where, with their phones, e-mails, addresses and messaging accounts, possible duplicates shown as you type, and every rename kept in a name history.
- The point of sale picks its customers from the CRM: search by name, company, phone or e-mail, or add someone without leaving the order; existing POS customers are moved into the CRM on update, and a renamed customer shows the new name on every order and receipt.
- Recording a delivery can pick its supplier from the CRM, personally or at their company, or still type one in; the item's history shows the supplier's current name.

### Fixed

- The platform's billing pages are one Billing entry in the Administration menu, opening the queue, with Queue, Organizations, Reports and Settings as tabs across the top.
- When existing customers, investors and borrowers are moved into the CRM, a person with the same name as one existing contact now joins that contact instead of becoming a duplicate.

## 0.4.0 (2026-11-29)

### New

- Print studio: a photo placed freely can now be straightened by a few degrees, with a slider or a typed angle, and every change can be undone.
- Print studio: the Layout tab uses the same five groups as the Print tab, so paper, cells, the selected cell or text, and saving are each in one place on both tabs.
- Print studio: the Print tab's options are now in five labelled groups — Paper and Layout on the left, the selected cells and their photo on the right, and printing always in view at the bottom right.

## 0.3.2 (2026-11-28)

### Fixed

- Daily backups and uploaded files now save on a Docker install: the installer gives the app its backups and files folders, which were the system's and refused every write. Run the installer again (or `kwtech update`) on an existing install to fix it.
- On Windows, the app now starts after a normal Shut down and power-on: the installer turns off Fast Startup and keeps WSL running (at startup, at sign-in and within 5 minutes whenever it stops). Run the installer again on an existing shop PC to get this.

## 0.3.1 (2026-11-21)

### Fixed

- kwtech can be installed on an Apple Silicon (M-series) Mac with `install-mac.sh`, and its images now also run natively on ARM computers.

## 0.3.0 (2026-11-21)

### New

- A new organization's overview shows what is left to set up (workspaces, staff, a role for each person), with a link to each step.

### Fixed

- A shop's install downloads the app from the project's own registry address, so new installs and updates can reach it.

## 0.2.0 (2026-11-21)

### New

- A forgotten password can be set again on the server computer with `kwtech recover-account`, for shops without email and for the super admin.

## 0.1.0 (2026-11-21)

### New

- kwtech can run on a shop's own computer in Docker, with its database and HTTPS included, and without an email account.
- A new install can be set up with one command that asks for the shop's name, its first workspace, the super admin and a first person for each role, then creates them all.

### Fixed

- The print agent reports its real version when a computer is paired, instead of 0.0.0.

