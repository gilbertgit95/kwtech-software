# Installing kwtech at a shop

Follow this alone, step by step. Steps marked **(by hand)** are yours; the
installer does and shows the rest. Print it before going.

## 0. Before going to the shop

- [ ] **The release**, from the project's Releases page, on a USB stick:
      `kwtech-install-<version>.zip`, and, if the shop's internet is slow,
      the images file `kwtech-images-<version>.tar`.
- [ ] **The router's admin password** (often on a sticker under the router).
- [ ] **A network cable** for the server PC, if the router is near it.
- [ ] **The people list:** the organization's name, the first workspace's
      name, and for each person their name, email, username and role
      (Organization owner, admin or user; in the workspace Admin, Supervisor
      or Staff). The owner is required. **Never write passwords on it.**
- [ ] **The printers' drivers**, from each maker's website.

The server PC: **Windows 11** (best), **Windows 10 version 22H2**, or
**Windows Server 2022 / 2025** (Settings, System, About), 64-bit, with
**8 GB of memory** and **20 GB free**, signed in with an **administrator**
account, and updated (Windows Update, then restart). A **Linux PC** (Ubuntu
or Debian) or an **Apple Silicon Mac** can be the server too: see their
sections near the end.

- **Windows 11 22H2 or newer** shares its network with the app directly.
- **Windows 10 22H2, Windows 11 21H2 and Windows Server** work through
  *forwarding*: Windows passes ports 80 and 443 to the app, and a task keeps
  that up to date (#285). The installer picks this by itself and says
  `Network: forwarded`. ⚠ **Windows 10 no longer gets security updates**
  (since 14 October 2025): the installer asks before going on. Plan to move
  the shop to Windows 11 or a newer PC.
- Older Windows (Windows 10 before 22H2, Windows Server 2019) cannot be the
  server.

## 1. Prepare the PC (by hand, 5 minutes)

1. **Same network as the phones:** the shop's own Wi-Fi or cable, ⚠ never a
   guest network (guest networks keep devices from reaching each other).
2. Plug in the cable if there is one, and turn Wi-Fi off on this PC.
3. Copy `kwtech-install-<version>.zip` to `C:\` and unzip it to
   `C:\kwtech-install`.

## 2. Run the installer

1. Start, type **PowerShell**, right-click, **Run as administrator**, Yes.
2. Type, then Enter:
   ```powershell
   cd C:\kwtech-install
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```
   With the images on the USB stick, add ` -FromImages D:\kwtech-images-<version>.tar`.
3. It checks the PC and shows `[ok]` or `[xx]` for each check. An `[xx]` says
   what to fix (and Troubleshooting below); fix it and run the same command
   again. **Running it again is always safe.**
4. **If it asks to restart:** save your work, restart, and **sign in again as
   the same user**. It continues by itself. If nothing happens within 2
   minutes, run step 2 again.

## 3. Answer its questions

- **The address**: it shows the one it found (`192.168.1.186`). Press Enter
  if it is right. **Write it down** (step 9).
- **Email for password resets**: an SMTP address if the shop has a mail
  account, or Enter to skip. Skipped, a forgotten password is reset on this
  PC (Troubleshooting).
- **Moving a shop from another computer?** Two questions; press Enter for
  both on a new shop. For a shop that already has kwtech, see *Moving a shop
  to a new PC* below: given a backup, it skips the shop questions that follow.
- It downloads the app and starts it (a few minutes the first time).
- **The shop and its first people**, from the people list:
  1. organization name, then Enter for the suggested key;
  2. first workspace name, then Enter;
  3. the **super admin**: name, email, username (Enter for the suggestion),
     password twice (nothing shows while typing);
  4. the **Organization owner** (required), then their workspace role
     (Enter for Workspace admin);
  5. for each other role, **y** to add a person or **n** to skip;
  6. **read the summary**, then **y**. Nothing is written before that.
- **Will this PC print?** **y** if a printer is connected to it.

At the end it opens **`https://localhost`** and prints the **MAC address** to
reserve. ⚠ On this PC always use `https://localhost`, never its own
`192.168.x.x` address (that one times out on this PC).

## 4. Reserve the address on the router (by hand) ⚠ do not skip

If the router gives this PC a new address one day, every phone loses the app
and every device shows a certificate warning.

1. Open the router's page: usually `http://192.168.1.1` or
   `http://192.168.0.1`, with its admin password.
2. Find **DHCP Reservation** (or *Address Reservation*, *Static Lease*,
   *IP & MAC Binding*), usually under LAN or DHCP.
3. Add this PC's **MAC address** and **address** from step 3. Save.
4. Restart this PC; in PowerShell run `ipconfig`: same address means done.

On Wi-Fi: turn off **Random hardware addresses** for the network (Settings,
Network & internet, Wi-Fi), or the MAC changes and the reservation stops
matching. A new or reset router loses the reservation: make it again.

## 5. Check it on this PC

1. `https://localhost` opens with a padlock, no warning. Sign in as the
   **super admin**; open **Server, Local network**: the address and two QR codes.
2. Sign out; sign in as the **owner**: the organization and its workspace are there.

## 6. Each printing PC (Windows 10 or 11)

1. **(by hand)** Install each printer with its maker's driver and print a
   Windows test page.
2. **(by hand)** On the workspace's **Printers** page, as a workspace admin:
   **Add a computer**, name it after the PC. The pairing code works **once,
   for 10 minutes**.
3. On the printing PC, PowerShell as administrator, from the bundle, as
   **one line** (split over two, PowerShell runs `-ExecutionPolicy` as a
   command of its own and says it is not recognized):
   - **Any other PC:**
     `powershell -ExecutionPolicy Bypass -File .\windows\install-print-agent.ps1`,
     then type the server's address and the code.
   - **The server PC itself:** answering **y** to *Will this PC print?*
     (step 3) already did this. Otherwise, add ` -ThisPc`:
     `powershell -ExecutionPolicy Bypass -File .\windows\install-print-agent.ps1 -ThisPc`,
     then type the code. ⚠ Never type the server's own address here: this
     PC cannot reach its own `192.168.x.x` address (step 3), so it stops with
     *Unable to connect to the remote server*.
4. **(by hand, other PCs)** Compare the certificate fingerprint it shows with
   the Local network page's; answer **y** only if they match. With `-ThisPc`
   there is nothing to compare: it reads the certificate from this PC's own
   install.
5. **(by hand)** Set that PC to sign in automatically and never sleep. It
   also keeps the agent up to date: from then on it follows the server's
   release by itself (Updating, step 5).
6. **(by hand)** **Test print** on each printer from the Printers page, and
   measure the page (lines the stated length, the corner 20 mm from the left
   and 30 mm from the top).

## 7. Each phone, tablet and other PC

On the shop's Wi-Fi: scan **QR code 1** on the Local network page to download
the certificate, install it (`docs/HTTPS.md` section 5 has each device), then
**QR code 2** to open the app.

- **Android:** Settings, search **CA certificate**, Install anyway, the file. Needs a screen lock.
- **iPhone / iPad:** Safari, Allow; Settings, **Profile Downloaded**, Install; then
  Settings, General, About, **Certificate Trust Settings**, turn it on. ⚠ The last step is the one usually missed.
- **Windows:** open the file, Install Certificate, **Local Machine**,
  **Trusted Root Certification Authorities**.

## 8. Before leaving: the final check

- [ ] The router reservation is made, and after a restart the address stayed (`ipconfig`).
- [ ] After that restart, a phone opened the app **without anybody signing in to the server PC**.
- [ ] Then **Shut down** (Start, Power, Shut down), switch the PC on again, and a phone opens the app within 2 minutes, again without signing in.
- [ ] A phone shows the padlock, and the point of sale shows **no** "Not live" note.
- [ ] Every printing PC shows **Online**, and a test print came out right.
- [ ] **Server, Backups** shows the daily 9 PM backup. Copy backups off the PC now and then.

## 9. The record sheet (leave a copy at the shop)

The installer writes `/opt/kwtech/RECORD.txt` inside WSL (version, address,
MAC, computer name, date). Add: the router's model, which PCs print, and the
super admin's email (**never** a password).

## On a Mac (Apple Silicon, M-series)

⚠ **Not yet run on a real Mac** (#233): try it on one before a shop relies on it.

**The Mac:** an M-series MacBook or Mac mini, **macOS 13 (Ventura) or newer**,
at least 16 GB of memory, signed in as an administrator, on the shop's own
network (not a guest network). Intel Macs are not supported. Printing still
needs a Windows PC with the print agent (step 6).

1. **Homebrew** (brew.sh), if the Mac does not have it: paste its install
   command into Terminal, then open a new Terminal.
2. Unzip `kwtech-install-<version>.zip` into your home folder, then:
   ```bash
   cd ~/kwtech-install-<version>
   bash install-mac.sh --dry-run    # what it would change
   bash install-mac.sh              # do it
   ```
   It installs **Colima** (free Docker for the Mac), starts it at sign-in,
   stops the Mac sleeping on power (asks your password), installs the app in
   `~/kwtech`, asks the same questions as on Windows (step 3), and makes the Mac
   trust the shop's certificate (asks your password again).
3. **At the end it checks whether phones can reach it.** `[ok] https://<address>
   answers` means yes. `[xx]` lists what to check: usually macOS's Firewall
   (System Settings, Network, Firewall) blocking incoming connections for
   `limactl`.
4. **(by hand)** System Settings, Users & Groups: **automatic sign-in** for
   this user. Colima runs as the signed-in user, so after a power cut the app
   comes back only once someone (or automatic sign-in) signs in. With
   FileVault on, macOS does not allow automatic sign-in: a person signs in
   after each restart.
5. **(by hand)** Reserve the Mac's address on the router (step 4; the MAC
   address is in `~/kwtech/RECORD.txt`), and register devices (step 7).

Day to day in Terminal: `kwtech status`, `kwtech logs api`, `kwtech update`,
`kwtech recover-account` (in `/opt/homebrew/bin`, or `~/kwtech/kwtech`).

**Trying it the first time:** after step 2, check these and note what you see:
`kwtech status` (all healthy); `https://localhost` opens with a padlock;
a phone on the same Wi-Fi opens `https://<address>`; restart the Mac, sign in,
and the app comes back by itself.

## On a Linux PC (Ubuntu or Debian)

⚠ **Not yet run on a real shop PC** (#285): the Installer CI runs it on
Ubuntu, and prepares every supported release in a container. Try it on one before a shop relies on it.

**The PC:** **Ubuntu 22.04, 24.04 or 26.04 LTS, or Debian 12 or 13**, 64-bit (an ordinary
Intel/AMD PC, or arm64), at least **8 GB** of memory and **20 GB** free, wired
or on the shop's own Wi-Fi (not a guest network), and a user who can use
`sudo`. Desktop or server edition, either works. Printing still needs a
Windows PC with the print agent (step 6).

1. Copy `kwtech-install-<version>.zip` to the PC and unzip it in your home
   folder, then in a Terminal:
   ```bash
   cd ~/kwtech-install-<version>
   sudo bash linux/prepare-linux.sh --dry-run    # what it would change
   sudo bash linux/prepare-linux.sh              # do it
   sudo bash install.sh                          # the app, in /opt/kwtech
   ```
   `prepare-linux.sh` checks the PC, installs **Docker Engine** with its
   compose plugin from Docker's own repository, starts Docker when the PC
   starts (and the app with it), stops the PC from sleeping, and opens ports
   80 and 443 if `ufw` or `firewalld` is on. Running it again is always safe.
   `install.sh` then asks the same questions as on Windows (step 3). With the
   images on a USB stick: `sudo bash install.sh --from-images /media/<you>/<stick>/kwtech-images-<version>.tar`.
2. **Nobody needs to sign in** after a power cut: Docker starts with the PC,
   and the app with Docker. (Set the BIOS to power on after a power loss if
   the PC has that setting.)
3. **(by hand)** Reserve the PC's address on the router (step 4; the MAC
   address is in `/opt/kwtech/RECORD.txt`), then register devices (step 7).
   Firefox or Chrome on this PC: open `https://localhost`; to make this PC
   trust the shop's certificate too, import `kwtech certificate` as an
   authority in the browser's certificate settings.

Day to day in a Terminal: `sudo kwtech status`, `sudo kwtech logs api`,
`sudo kwtech update`, `sudo kwtech recover-account`.

**Trying it the first time:** after step 1, check these and note what you see:
`sudo kwtech status` (all healthy); a phone on the same Wi-Fi opens
`https://<address>` and signs in; restart the PC without signing in, and the
phone reaches the app again within two minutes.

## Day to day, in PowerShell

```powershell
wsl -d Ubuntu -u root kwtech status            # is everything running
wsl -d Ubuntu -u root kwtech logs api          # what the app is doing (Ctrl+C stops)
wsl -d Ubuntu -u root kwtech recover-account   # a new password for an account
wsl -d Ubuntu -u root kwtech update            # the newest release, safely (below)
wsl -d Ubuntu -u root kwtech restore FILE      # the shop's data from a backup (Moving a shop to a new PC)
wsl -d Ubuntu -u root kwtech address 192.168.1.50   # this PC got a new address: the app moves to it
```

**The app runs inside WSL, so WSL must keep running.** The installer sets
this up: the task `kwtech WSL at startup` starts WSL when Windows starts, at
sign-in, and again within 5 minutes whenever it stops; and **Fast Startup is
off**, so Shut down really shuts down (with Fast Startup on, the next
power-on is a resume and no startup task runs). Don't run `wsl --shutdown`
on the server PC: the app stops until the task starts WSL again, within 5
minutes. Big Windows updates can turn Fast Startup back on; check it as in
Troubleshooting.

## Moving a shop to a new PC

The new PC starts with the shop's data, and every phone keeps working without
registering again.

**From the old PC, on a USB stick** (never by email: both hold private data):

- **The shop's backup:** on the old install, **Server, Backups**, **Back up
  now**, then download it (`kwtech-<date>-<time>-manual.dump`).
- **Its certificate authority:**
  - an install made with this installer: `wsl -d Ubuntu -u root kwtech export-certificate /mnt/c/kwtech-ca.tgz`
    on the old PC (on Linux or a Mac, `kwtech export-certificate ~/kwtech-ca.tgz`), then `C:\kwtech-ca.tgz`;
  - an older install run from the project folder: its **`.caddy`** folder (or a `.zip` of it).

**On the new PC**, copy both to `C:\kwtech-restore`, then run the installer
with them (one line):

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Restore C:\kwtech-restore\kwtech-2026-12-20-101500-manual.dump -Certificate C:\kwtech-restore\.caddy
```

Or run it as usual and answer its two questions with those paths. It installs,
uses the old authority, and loads the backup **instead of** asking for the shop
and its people. Then reserve the new PC's address (step 4). If the address is
not the old PC's, phones open the new one (QR code 2); they already trust it.
On Linux or a Mac: `install.sh --restore FILE --certificate PATH`.

- **Accounts and passwords are the backup's.** Two-step sign-in works only
  with the old install's `AUTH_MFA_SECRET_KEY`; otherwise remove it for that
  person with `kwtech recover-account`.
- **The backup must be from this release or an older one.** An older one is
  brought up to date as the app starts. A newer one is refused and nothing is
  changed: install that release instead.
- Once it works, delete the files in `C:\kwtech-restore`.

**On a PC that is already installed:**

```powershell
wsl -d Ubuntu -u root kwtech restore /mnt/c/kwtech-restore/kwtech-2026-12-20-101500-manual.dump
wsl -d Ubuntu -u root kwtech restore-certificate /mnt/c/kwtech-restore/.caddy
```

`restore` replaces all the data: it asks first, keeps a safety copy in
`/opt/kwtech/backups/before-restore-<time>`, and puts it back by itself if the
app does not come up on the backup. After `restore-certificate`, run
`install.ps1` again so this PC trusts the certificate.

## Updating

Do it when someone can check the shop afterwards, not just before opening.

1. PowerShell as administrator: `wsl -d Ubuntu -u root kwtech update`.
2. It shows the version it moves from and to, and that release's notes. Answer **y**.
3. It **backs up first** (the database, the shop's certificate authority and
   the settings, in `/opt/kwtech/backups/update-<from>-to-<to>-<time>`), and
   stops if the backup fails.
4. It updates and waits until everything is healthy. **If the new version
   does not come up, it goes back to the old one by itself**, restoring the
   database if the new one had changed it, and says what failed.
5. **The print agents follow by themselves** (from 0.16.0): each printing PC
   checks the server's release every night at 2 AM and a few minutes after
   sign-in, and installs the agent of exactly that release (task
   `kwtech print agent update`; what it did is in
   `C:\kwtech-print-agent\update.log`). To do it now instead of waiting, on
   that PC: `powershell -ExecutionPolicy Bypass -File C:\kwtech-print-agent\update-agent.ps1`.
   An agent installed before 0.16.0 has no such task: run step 6 once on it
   with the new release's bundle (`-ThisPc` on the server PC, the address on
   every other; the pairing is kept), and it follows from then on.

Offline, from a USB stick: unzip the new `kwtech-install-<version>.zip`,
then `kwtech update --bundle <that folder as WSL sees it, e.g. /mnt/d/kwtech-install-<version>> --from-images /mnt/d/kwtech-images-<version>.tar`.

## Troubleshooting

| What you see | Why | What to do |
|---|---|---|
| "Windows 10 version 22H2, or Windows 11 is needed" | an old Windows 10 (or Server before 2022) | Update Windows (Settings, Windows Update), then run step 2 again |
| "Continue on Windows 10?" | Windows 10 has no security updates since October 2025 | Answer **y** to install anyway (it works), and plan the move to Windows 11 |
| `kwtech status` says *Windows forwards to …, but WSL is at …* or *Port 443 is not forwarded* | forwarded mode (Windows 10, Server): WSL restarted with a new address and the task has not caught up | Wait 5 minutes. Now: PowerShell as administrator, `powershell -ExecutionPolicy Bypass -File C:\ProgramData\kwtech\forward-ports.ps1`. Still not: run step 2 again (it puts the task back); the log is `C:\ProgramData\kwtech\forward-ports.log` |
| "Ports 80 and 443 must be free … in use by …" | another web server (IIS, Skype, another app) | Stop or uninstall what it names, run again |
| "Virtualization is off" | the PC's firmware setting | Restart into BIOS/UEFI (F2, F10 or Del at start), turn on Intel VT-x / AMD-V / SVM |
| It did not continue after the restart | signed in as another user | Sign in as the user who started it; run step 2 again |
| "Not healthy after 6 minutes", with log lines | a service would not start | Run it again once. If it repeats, photograph the screen; the shop's data is untouched |
| A phone cannot open the app | not on the shop's Wi-Fi, a guest network, or the PC asleep | Same Wi-Fi, not guest; the server PC on and awake |
| The app is not running after switching the server PC on | WSL was not started: Fast Startup back on (after a big Windows update), or the task missing or old | Wait 2 minutes after switching on, then `wsl -d Ubuntu -u root kwtech status`. Still down: **Restart** (not Shut down) to get going now, then run step 2 again, which turns Fast Startup off and updates the task. To check by hand: `powercfg.cpl`, *Choose what the power buttons do*, *Turn on fast startup* unticked |
| It worked yesterday; today nothing reaches it | the address changed (no reservation) | `ipconfig`; reserve the OLD address again (step 4) and restart. Or keep the new one: `wsl -d Ubuntu -u root kwtech address <new address>`, reserve THAT on the router, and phones open it (QR code 2); they keep trusting the certificate |
| "Not private" / "Not secure" on a phone | the certificate is not installed, or not trusted (iPhone) | Step 7 again; on iPhone, **Certificate Trust Settings** |
| The point of sale says "Not live" | opened through the wrong address | `https://<address>`; on the server PC `https://localhost` |
| A printing PC shows Offline | nobody signed in, asleep, or off the network | Automatic sign-in, never sleep, check its network |
| Server, Backups shows no daily backup, or an upload fails | an install made before 0.3.2: the backups and files folders were not the app's | Run step 2 again (or `kwtech update`): it hands the folders to the app, and keeps the data |
| *Unable to connect to the remote server* from `install-print-agent.ps1`, on the server PC | it was given this PC's own address, which this PC cannot reach (other devices can) | Run it with ` -ThisPc` instead (step 6) |
| *-ExecutionPolicy is not recognized* | the command was split over two lines | Paste it as one line |
| "The code has expired" when pairing | codes last 10 minutes, once | Add the computer again for a new code |
| Forgot a password | | With email: *Forgot password* on the sign-in page. Without, or for the super admin: on the server PC, `wsl -d Ubuntu -u root kwtech recover-account` |
