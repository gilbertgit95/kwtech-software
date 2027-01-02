# @kwtech/print-agent

A small program on a shop's computer. It pairs that computer with one
workspace, connects **out** to the server (the shop opens no port), reports
the printers the operating system has installed, with their papers and
printable areas, and **prints the PDFs the workspace sends it**. The web app's
Printers page (`module-print`) lists the printers and prints a ruler page; the
print studio prints its results through it.

How a job travels, and what the server keeps (nothing of the file):
`packages/module-print/README.md`.

## Setting up a computer

For the computer in a shop that the printers are connected to. Done once per
computer. The Printers page in the web app has the same steps as a "Setup
guide", with the server's two addresses ready to copy.

**What the computer needs**

- Windows 10 or 11, 64-bit, **or Linux with CUPS** (see "Setting up a Linux
  computer" below for what differs), switched on whenever the shop prints.
- Each printer installed in the operating system, and able to print its own
  test page. A printer the system does not list, the agent does not see.
- Node.js 22 or newer **on that system** (on Windows, check `node -v` in
  PowerShell, not in a WSL terminal).
- A way to the server: `localhost` when the server runs on the same computer
  (including inside WSL), otherwise its public `https://` address.

The steps below are written for Windows; on Linux they are the same but for
step 2 and starting it with the machine.

**1. Build the agent** (on a computer with this repository)

```bash
pnpm install
pnpm --filter @kwtech/print-agent bundle
```

That writes one file, `apps/print-agent/dist/bundle/print-agent.mjs`.

**2. Put it on the shop's computer**, in a folder that will stay, with the one
library it does not carry inside it. In PowerShell:

```powershell
mkdir C:\kwtech-print-agent
cd C:\kwtech-print-agent
npm init -y
npm install pdf-to-printer@5.8.1
# then copy print-agent.mjs into this folder
```

`pdf-to-printer` brings SumatraPDF, which does the printing. Nothing else is
installed, and nothing is added to Windows.

**3. Tell it where the server is.** In that folder, make a file named
`.env.local`:

```ini
API_URL="https://app.example.com/api/v1"
WS_URL="wss://app.example.com/api/v1/graphql"
```

- Both must name the same host and port. `WS_URL` is `API_URL` with `ws` for
  `http` and `/graphql` on the end.
- For a server on this same computer: `http://localhost:8080/api/v1` and
  `ws://localhost:8080/api/v1/graphql`. Windows reaches a server running in
  WSL through `localhost`.
- Anywhere but `localhost` they must be `https://` and `wss://`, or the agent
  refuses to start.
- On the shop's network, from another computer, that is the server's
  `https://<address>`, whose certificate comes from the shop's own authority:
  set `NODE_EXTRA_CA_CERTS` to the downloaded `kwtech-local-ca.crt`
  ([docs/HTTPS.md](../../docs/HTTPS.md) §8).
- Every other setting is optional; see "Settings" below.

**4. Check it sees the printers**, before pairing:

```powershell
node print-agent.mjs printers
```

It lists each printer with its paper types and qualities, and asks no server.
It takes about half a minute.

**5. Pair it with a workspace.** In the web app, open the workspace's
**Printers** page, press **Add a computer**, and name it. That needs
`print:manage_agents`, which workspace admins hold. On the computer:

```powershell
node print-agent.mjs pair ABCDE-FGHJK
```

The code works once, for ten minutes. A workspace may have 2 paired computers
unless its plan says otherwise.

**6. Start it, and leave it running.**

```powershell
node print-agent.mjs start
```

It logs `Connected.` and then `Reported N printer(s)`, and the computer shows
Online on the Printers page. Printing works only while this is running.

**7. Test each printer.** On the Printers page press **Test print** on a
printer and measure the page: both lines the length it says, the corner 20 mm
from the left edge and 30 mm from the top. If they are not, see "Printing"
below: the queue's own preferences in Windows are resizing the page.

### Starting it with Windows

⚠ Not tried here; these are Windows' own steps. In **Task Scheduler**, create
a task that runs **at log on** of the user who paired it, with program `node`,
arguments `print-agent.mjs start`, and "Start in" set to the agent's folder.
The pairing is kept per Windows user (`%APPDATA%\kwtech-print-agent`), so the
task must run as the user who ran `pair`, or `PRINT_AGENT_STATE_DIR` must
point somewhere both can read.

### Setting up a Linux computer (#300)

⚠ **Written from the CUPS documentation and tried on a real CUPS in a
container (2026-12-07), not yet on the shop's printers.** The test print on
each printer (step 7) is what proves it.

The agent asks **CUPS**, Linux's print system, what is installed and prints
through it: `lpstat`, `lpoptions` and `lp`, and each queue's description
(PPD). It knows **no brand and no model**. A printer of any make is set up in
CUPS, never in the agent, and an unknown one still lists and prints, with
fewer settings.

**Adding a printer**, in this order:

1. **Driverless first.** Most printers made in the last ten years speak IPP
   Everywhere / AirPrint on the network, or IPP-over-USB (`ipp-usb` package).
   In the CUPS page (`http://localhost:631`, Administration → Add Printer) or
   the desktop's printer settings, choose the printer and the
   "IPP Everywhere" / "driverless" model. No maker's driver is needed.
2. **Otherwise the maker's Linux driver**, or Gutenprint
   (`printer-driver-gutenprint`), which covers hundreds of inkjets.
3. **Otherwise a sibling model's PPD.** Any installed PPD can be chosen for a
   queue. Check first whether the real model is listed:
   ```bash
   lpinfo -m | grep -i -E "L110|L120|L121"
   sudo lpadmin -p Epson-L121 -v "<the usb://… address from lpinfo -v>" -m "<the PPD>" -E
   ```
   ⚠ The agent reports papers, printable areas, paper types and qualities
   **from the PPD**, so with a borrowed one it reports the sibling's.

Then check it: `lp -d <queue> /usr/share/cups/data/testprint` prints CUPS's
test page, and `node print-agent.mjs printers` shows what the agent sees.

**A receipt printer (ESC/POS, 58 or 80 mm, any brand):**

- **On the network**: one line in `PRINT_AGENT_NETWORK_PRINTERS`, exactly as
  on Windows. Nothing in CUPS.
- **On USB**: a CUPS **raw** queue on its device, which passes the agent's
  bytes through untouched:
  ```bash
  lpinfo -v                                   # find its usb://… address
  sudo lpadmin -p Receipt -v "usb://…" -E     # no -m: a raw queue
  ```
  CUPS prints "Raw queues are deprecated"; they still work in CUPS 2.x.
  Each copy is sent as its own job.

**Step 2 on Linux.** Put `print-agent.mjs` in a folder that stays, such as
`~/kwtech-print-agent`. It needs **no** `npm install`: `pdf-to-printer` is for
Windows only and is never loaded on Linux.

**Its user.** Any user can list and print. A user in the `lp` group reads
each queue's PPD from `/etc/cups/ppd`; any other user gets the same file
from CUPS at `http://localhost:631/printers/<queue>.ppd`. Pair and start it
as the same user (the pairing is kept in `~/.config/kwtech-print-agent`).

**Starting it with the machine**, with `systemd` (⚠ untried here):

```ini
# /etc/systemd/system/kwtech-print-agent.service
[Unit]
Description=kwtech print agent
After=network-online.target cups.service
Wants=network-online.target

[Service]
User=shop
WorkingDirectory=/home/shop/kwtech-print-agent
ExecStart=/usr/bin/node print-agent.mjs start
Restart=on-failure
RestartSec=10
# A computer revoked in the web app exits 2 on purpose: leave it stopped.
RestartPreventExitStatus=2

[Install]
WantedBy=multi-user.target
```

`sudo systemctl enable --now kwtech-print-agent`, and its log with
`journalctl -u kwtech-print-agent -f`. `User` is the one who ran `pair`.
⚠ systemd counts any exit but 0 as a failure, so without
`RestartPreventExitStatus=2` a revoked computer would be started again every
ten seconds, refused every time.

**Inside WSL** the agent stays on the fake printers unless
`PRINT_AGENT_DRIVER=cups` is set: WSL's printers are Windows', and it has no
CUPS of its own.

### Updating it

Build the bundle again, stop the agent, replace `print-agent.mjs`, and start
it. The pairing and the settings are in other files and are kept.

### Moving or removing a computer

- **Stop it printing for the workspace:** press **Revoke** on its card. The
  running agent notices within 30 seconds and exits.
- **Pair it again, or with another workspace:** `node print-agent.mjs unpair`
  on it, then pair with a new code. A computer is paired with one workspace
  at a time.

### One computer, several workspaces

Not supported yet: an agent holds one pairing, and `pair` refuses a second.
Building it properly (one agent, several pairings, one line of jobs) is put
off and described in PLAN §12.116.

⚠ Untried stopgap: a copy of the agent per workspace, each in its own folder
with its own `PRINT_AGENT_STATE_DIR`. The copies do not know of each other, so
two jobs can reach one printer at the same moment, and one that sets a paper
type or quality could pass its settings to the other.

### When it does not work

| It says, or you see | Why | Do |
|---|---|---|
| `The server at … could not be reached` | `API_URL` is wrong, or the computer has no way to it | open that address in a browser on the same computer |
| `The server did not accept that code` | mistyped, used already, older than ten minutes, or the workspace has all the computers it may | make a new code; revoke a computer if the workspace is full |
| `This computer is already paired` | it holds a pairing | `unpair`, and revoke the old one in the web app |
| `The print agent's settings are not valid` | `.env.local` is missing a line, or uses `http://` away from `localhost`, or names two servers | fix the file; the message says which line |
| `Not paired` on `start` | `pair` was run as another Windows user, or with another state folder | pair as the user who starts it |
| The computer shows Offline in the web app | the agent is not running, or cannot reach `WS_URL` | start it; read its last lines |
| It stops with "revoked in the web app" | somebody pressed Revoke | `unpair`, then pair again |
| A printer is missing | the system does not list it, or it is a name in `PRINT_AGENT_EXCLUDE_PRINTERS` | install it in Windows, or in CUPS on Linux (`lpstat -p` lists it); the list is read again every 5 minutes |
| `CUPS is not installed on this computer` (Linux) | there is no `lpstat` | `sudo apt install cups`, or set `PRINT_AGENT_DRIVER=fake` to develop without printers |
| `CUPS could not be asked for its printers — Scheduler is not running.` (Linux) | the `cups` service is stopped | `sudo systemctl start cups` |
| A paper type or quality is missing on Linux | the queue's driver names it in words the agent does not know | it prints as the queue is set; set it in CUPS (`lpoptions -p <queue> -o …`) |
| Fax and "Print to PDF" queues are listed | Windows lists them as printers | name them in `PRINT_AGENT_EXCLUDE_PRINTERS` |
| A print comes out a little large or small | the queue's Printing Preferences in Windows fit the page onto another paper | set the queue's paper to the one loaded and turn off Reduce/Enlarge; test print again |
| A print uses the wrong paper type | none was chosen, so the queue's own was used | choose one in the studio's print dialog, or set the queue's in Windows |

## Commands

On a shop's computer every command is run as `node print-agent.mjs <command>`
from the agent's folder.


```
print-agent pair <code>   pair this computer, with the code from the web app
print-agent start         connect, stay connected, and print what is sent
print-agent printers      list the printers this computer would report (asks no server)
print-agent status        say whether this computer is paired, and to what
print-agent unpair        forget the pairing on this computer
print-agent pretend-printer [port] [58|80]
                          a pretend network receipt printer, for developing (needs no server)
```

In the repository: `pnpm --filter @kwtech/print-agent build`, then
`pnpm --filter @kwtech/print-agent agent <command>` from `apps/print-agent`.
`pnpm --filter @kwtech/print-agent bundle` writes one file,
`dist/bundle/print-agent.mjs`, which needs only Node >= 22 beside it.

### Developing

`pnpm dev` and `pnpm start` at the repository root leave the agent out (their
scripts filter it), so that working on the web side does not pay for it in
memory. Run the server with `pnpm dev` or `pnpm dev:api`, and the agent in a
second terminal, from the repository root:

```
pnpm dev:print-agent              print-agent start, rebuilt and restarted on every edit
pnpm dev:print-agent printers     the same for another command
pnpm start:print-agent            build once, then print-agent start (no watching)
```

`dev:print-agent` is `scripts/dev.mjs`: `tsc --watch` beside `node --watch`. A
command that ends (not paired yet, revoked) is run again on the next edit, not
treated as a crash. Pair once, outside it:
`pnpm --filter @kwtech/print-agent agent pair <code>`. ⚠ An edit to
`@kwtech/module-print` reaches the running agent only when something rebuilds
that package (`pnpm dev`, or its own `dev`).

⚠ Settings come from `.env.local` here, not from the shell: turbo does not
pass a variable it was not told about on to the task.

`start` exits 2 when the server says the computer was revoked, and does not
try again: a revoked secret cannot become good.

## Settings

Copy `.env.example` to `.env.local` (or `.env`). The agent reads it from the
folder it is run in, else from the folder the program is in, so a startup task
needs no working folder set. Variables already set win over the file.

| Variable | Empty means | For |
|---|---|---|
| `APP_ENV` | `local` | which environment this is |
| `API_URL` | required | the server, `http://localhost:8080/api/v1` locally |
| `WS_URL` | required | its socket, `ws://localhost:8080/api/v1/graphql` locally |
| `PRINT_AGENT_STATE_DIR` | `%APPDATA%\kwtech-print-agent`, or `~/.config/kwtech-print-agent` | where the pairing is kept |
| `PRINT_AGENT_EXCLUDE_PRINTERS` | the ones Windows adds itself (Print to PDF, XPS, Fax, OneNote) | exact names never reported, comma separated; `none` reports all |
| `PRINT_AGENT_DRIVER` | `windows` on Windows, `cups` on Linux, `fake` inside WSL and anywhere else | `cups` asks Linux's print system (#300); `fake` invents two printers, for developing |
| `PRINT_AGENT_NETWORK_PRINTERS` | none | receipt printers on the network NOT installed in Windows: `Counter 1=192.168.1.50; Kitchen=192.168.1.51:9100` |
| `PRINT_AGENT_VIRTUAL_RECEIPTS` | off | **developing only**: `on` (or a folder) adds two virtual receipt printers that write each roll as a text file. Refused in production |

## What it refuses, and why

- **A plain `http://` or `ws://` URL anywhere but localhost.** The secret
  crosses that connection every time.
- **A `WS_URL` on another host or port than `API_URL`.** The secret `API_URL`
  issued is presented to `WS_URL`.
- **An `API_URL` other than the one it was paired with.** Unpair and pair
  again; the secret is not sent to another server.
- **Pairing twice.** `unpair` first, and revoke the old one in the web app.

## The secret

Issued by the server at pairing, never typed, never printed by any command,
and not a setting. It is kept in `agent.json` in the state folder, in the
clear, mode 0600 where the system honours one. ⚠ Anybody who can read that
user's files can act as this computer until it is revoked in the web app
(PLAN §12.113).

## While connected

- A heartbeat every 30 s. One left unanswered for 30 s ends the connection
  and the agent reconnects: a socket can die without closing.
- The printers are read at connect and every 5 minutes, and sent only when
  they changed. A printer Windows describes in a way the server would refuse
  is left out and named in the log, so one bad driver does not hide the rest.
- A lost connection is retried after 2 s, doubling to 60 s.

## Printing

- A job arrives on the socket. The agent fetches its file from the server
  over HTTP, presenting its secret, and checks the length against the job's.
- **One job at a time, in the order they came.**
- The file is on this computer's disk **only while it prints**: in a folder
  made for that one job in the system's temporary folder, removed afterwards
  whether it printed, failed or threw.
- It is printed at actual size (`noscale`) on the paper the job names, which
  is one this printer reported. ⚠ Windows' "User-Defined" paper is never
  reported: it is whatever size was last typed into the driver.
- ⚠ **"Actual size" depends on the queue's own preferences in Windows, and
  the agent does not check them.** A queue set to fit pages onto another
  paper (Epson: Reduce/Enlarge, or a custom paper saved as its Document
  Size) resizes every job: an A4 photo came out 2.8% large on a queue saved
  with a 8.5 × 13 inch paper. Set the queue's paper to the one it is loaded
  with and turn resizing off, in its Printing Preferences. A ruler page from
  the Printers page shows whether a queue is right.
- **A paper type and a quality**, when the job names them, are set on the
  queue for that one job and put back afterwards, printed or failed. They
  are the driver's own (`print-agent printers` lists them, the current one in
  brackets). ⚠ For those seconds anything else this Windows user prints on
  that queue gets them too, and an agent killed in between leaves the queue
  as the job set it (PLAN §12.115). A setting that cannot be set stops the
  job: glossy printed as plain is a ruined sheet.
- The driver decides the resolution, and may not do a combination at all;
  the log then says what it printed with instead. "Sent" means Windows took the job, ⚠ not that
  paper came out.
- **On Linux (CUPS)** the same rules hold by other means: `lp -o
  print-scaling=none`, the paper named by the queue's own `PageSize` keyword
  (or `media` on a queue with no PPD), and the paper type and quality as
  `-o <option>=<choice>` for that one job. Nothing is set on the queue and
  put back. A paper or setting the last listing does not have is refused.
- A job another socket of this computer already took is skipped, not failed.
- With `PRINT_AGENT_DRIVER=fake` nothing is printed: the log says the file's
  length and SHA-256, which is how to check that what arrived is what was sent.

## Receipts (#144)

A receipt job carries **ESC/POS bytes** (`encodeReceipt` in `@kwtech/module-print`),
not a PDF, and the agent sends them to the printer **as they are** — the fast
way a thermal printer prints text, cutting the paper and opening the drawer
itself.

- **A receipt printer installed in Windows** (USB, network, serial,
  Bluetooth): through its own queue with the spooler's `RAW` data type
  (`WINDOWS_RAW_SCRIPT`). The driver stays installed and renders nothing, so
  the same printer still prints documents.
- **A network receipt printer not installed in Windows**: named in
  `PRINT_AGENT_NETWORK_PRINTERS`, reported as a printer, and sent the bytes on
  its port (9100 unless given). It prints receipts only: a document sent to it
  is refused with that reason.
- **No printer yet?** Developing needs none:
  - `PRINT_AGENT_VIRTUAL_RECEIPTS=on` adds "Virtual receipt printer, 80 mm" and
    "58 mm". Each receipt is read back from its bytes and written as a text
    roll to the state folder's `virtual-receipts/` (and the log), with ✂ where
    it cuts and `[drawer opened]` where the drawer opens.
  - `print-agent pretend-printer 9100` listens like a network printer and draws
    every receipt sent to it; name it `Pretend=127.0.0.1:9100` in
    `PRINT_AGENT_NETWORK_PRINTERS`. That is the network path exactly as a real
    printer receives it.
  - To try the Windows queue path with no thermal printer: add a printer with
    Windows' built-in **Generic / Text Only** driver on the port **FILE:**;
    each receipt sent to it asks where to save the bytes.
- With `PRINT_AGENT_DRIVER=fake`, a receipt on a fake printer logs its length
  and SHA-256, as a PDF does.
- ⚠ **Update the server first, then every shop's agent, before anybody prints
  a receipt.** An agent newer than the server gets no jobs at all, and one
  older than receipts cannot print them (PLAN §12.143–144).
  From 0.16.0 a shop's agents do the second half by themselves:
  `install-print-agent.ps1` registers `kwtech print agent update`, which runs
  `deploy/windows/update-agent.ps1` (shipped in the agent zip with a
  `VERSION` file) nightly and after sign-in, and installs the agent of exactly
  the release the server's `/api/v1/health` names (PLAN §13, 2027-01-02).

## Windows

Printers are read by PowerShell 5.1 (`powershell.exe`) through .NET and
`DeviceCapabilities`; nothing is installed and nothing is changed. The agent
must run under **Windows** Node: WSL does not see Windows printers. Reading
takes about half a minute for ten queues.

## Linux

Printers are read with `lpstat -p` and `-d`, `lpoptions -p <queue>` (the
state, the reasons and the model) and each queue's PPD (papers in points,
printable areas from `*ImageableArea`, which counts from the LOWER left);
with no PPD, `lpoptions -l` and the sizes written in PWG paper names
(`iso_a4_210x297mm`). The commands run with `LC_ALL=C`, because `lpstat`
translates the words it is read by. The status follows IPP's rules: a reason
ending `-warning` (low ink) still prints, `-error` does not, and
`offline-report` is offline.

The paper type and quality are the first of a short list of option names
drivers use (`CUPS_MEDIA_TYPE_OPTIONS`, `CUPS_QUALITY_OPTIONS` in
`src/printers/cups-convert.ts`: `MediaType`, `cupsPrintQuality`,
`StpQuality`, …); their choices are always the driver's own. That list is
the one place to add a name, never an `if` on a brand.

## Tests

`pnpm --filter @kwtech/print-agent test`. The socket and PowerShell are seams
(`open` in `run.ts`, `run` in `printers/windows.ts`), so the suite needs
neither a server nor a printer. ⚠ Not covered by any test: the PowerShell
script itself, and a job through the Windows driver onto paper.

The CUPS driver is tested on sample output in each documented shape (a
maker's PPD, a driverless PPD, a raw queue, no PPD at all, and options the
agent does not know), with `run` and `readPpd` in `printers/cups.ts` as the
seams. Tried on 2026-12-07 against a real CUPS 2.4 in a Debian container,
with no printer: a Gutenprint L120 queue, a CUPS-PDF queue and a raw queue
were listed, as root and as a user outside `lp`; an A4 page printed on A4
put its 20 × 30 mm corner where it was drawn, to 0.05 mm; and a receipt sent
raw with two copies reached a socket printer as two identical byte streams.

Proven by hand on 2026-10-07: under Windows Node, paired with a server in WSL
over `localhost`, a ruler page on A4 on an Epson L5290 (network, Epson's
driver) and on a USB Epson through Windows' generic class driver. Both
measured accurate.

Run for real on 2026-10-07, by a script and not by this suite, with the fake
driver against the local server: pairing, the socket, a 24 MB file through
the web app's handler arriving with the same SHA-256, each refusal, and a
revoked agent stopping by itself with exit 2.
