import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paperKey } from './convert.js';
import {
  type CupsPaperChoice,
  type CupsQueueDetails,
  parseCupsSettingId,
  parseLpoptions,
  parseLpoptionsList,
  parseLpstatDefault,
  parseLpstatPrinters,
  parsePpd,
  toCupsReport,
} from './cups-convert.js';
import type { PrinterDriver } from './driver.js';

/**
 * The printers CUPS has installed — Linux's print system — and printing on
 * them through it (#300). Every printer CUPS can print to, of any brand:
 * driverless (IPP Everywhere, AirPrint, IPP-over-USB), a maker's driver, or a
 * raw queue for a receipt printer. A printer is set up in the operating
 * system, never in this agent.
 *
 * ⚠ WRITTEN FROM THE CUPS DOCUMENTATION, NOT YET RUN AGAINST A REAL PRINTER.
 * The parsing is tested on sample output in the documented formats; the test
 * prints the issue asks for (#300) are what proves it on paper.
 */

/** `lpstat` and `lpoptions` answer at once; a minute is a scheduler that hung. */
const COMMAND_TIMEOUT_MS = 60_000;

/** A PPD is tens of kilobytes; a few printers' answers, a few more. Past this is a runaway. */
const COMMAND_MAX_BYTES = 16 * 1024 * 1024;

/** Where CUPS keeps each queue's PPD (`ServerRoot`/ppd). Readable by root and the `lp` group. */
const CUPS_PPD_FOLDER = '/etc/cups/ppd';

/**
 * Where the local scheduler hands a queue's PPD to anybody on this computer
 * (`/printers/<name>.ppd`), for an agent not in the `lp` group.
 */
const CUPS_LOCAL_URL = 'http://localhost:631';

/** How long the scheduler is given to hand a PPD over before the agent goes on without it. */
const PPD_FETCH_TIMEOUT_MS = 10_000;

export type CupsCommand = 'lpstat' | 'lpoptions' | 'lp';

/** Runs one CUPS command and returns what it printed. The seam the tests replace. */
export type RunCups = (command: CupsCommand, args: readonly string[]) => Promise<string>;

/** A queue's PPD as text, or null where it cannot be had. The other seam the tests replace. */
export type ReadPpd = (queue: string) => Promise<string | null>;

/** A command's failure, with what it said on its way out, so a caller can tell "no printers" from "no CUPS". */
export class CupsCommandError extends Error {
  constructor(
    message: string,
    readonly stderr: string,
    readonly missing: boolean,
  ) {
    super(message);
    this.name = 'CupsCommandError';
  }
}

/**
 * The real commands.
 *
 * ⚠ `LC_ALL=C`: `lpstat` translates its sentences ("is idle", "disabled",
 * "system default destination") into the computer's language, and they are
 * read word for word. `lp`'s errors are only shown to a person, but one
 * language in the log is easier to search.
 */
export const runCupsCommand: RunCups = (command, args) =>
  new Promise((resolve, reject) => {
    execFile(
      command,
      [...args],
      {
        env: { ...process.env, LC_ALL: 'C', LANG: 'C' },
        timeout: COMMAND_TIMEOUT_MS,
        maxBuffer: COMMAND_MAX_BYTES,
        encoding: 'utf8',
      },
      (error, stdout, stderr) => {
        if (!error) {
          resolve(stdout);
          return;
        }
        const missing = (error as { code?: unknown }).code === 'ENOENT';
        reject(new CupsCommandError(stderr.trim() || error.message, stderr, missing));
      },
    );
  });

/**
 * A queue's PPD: the file CUPS keeps, else the copy the local scheduler
 * serves. Null when neither answers — a CUPS without PPDs, a raw queue (which
 * has none) — and the driver falls back to `lpoptions -l`.
 *
 * ⚠ THE NAME IS CHECKED BEFORE IT BECOMES A PATH. It came from `lpstat`, but
 * a name with a slash or a dot-dot must not read another file.
 */
export const readCupsPpd: ReadPpd = async (queue) => {
  if (!/^[^/\\\s]+$/u.test(queue) || queue.includes('..')) return null;
  try {
    return await readFile(join(CUPS_PPD_FOLDER, `${queue}.ppd`), 'utf8');
  } catch {
    // Not readable by this user (not in `lp`), or not there: ask the scheduler.
  }
  try {
    const response = await fetch(`${CUPS_LOCAL_URL}/printers/${encodeURIComponent(queue)}.ppd`, {
      signal: AbortSignal.timeout(PPD_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const text = await response.text();
    // A scheduler that answers with its HTML error page has no PPD for this queue.
    return text.startsWith('*PPD-Adobe') ? text : null;
  } catch {
    return null;
  }
};

/** The command's own words, without its name in front (`lp: …`). */
function detailOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/^(lp|lpstat|lpoptions):\s*/u, '');
}

/**
 * Every printer CUPS lists, minus the excluded ones, with its papers and
 * settings; and printing on them with `lp`.
 *
 * ⚠ `print-scaling=none` ON EVERY PDF. The page is already the paper's size;
 * CUPS's default for a PDF (`auto`) shrinks a page that does not fit the
 * printable area, and an exact layout would come out a few percent small —
 * the same trap `scale: 'noscale'` closes on Windows.
 *
 * ⚠ A PAPER, PAPER TYPE OR QUALITY IS NAMED BY THE QUEUE'S OWN KEYWORD, from
 * the last listing, and one the listing does not have is refused, never
 * guessed: printing on "whatever is loaded", or plain where glossy was asked,
 * ruins the sheet. Unlike Windows, nothing is set on the queue and put back:
 * `lp -o` applies to the one job.
 */
export function createCupsDriver(
  excluded: readonly string[],
  options: {
    run?: RunCups;
    readPpd?: ReadPpd;
    onSkipped?: (names: readonly string[]) => void;
  } = {},
): PrinterDriver {
  const run = options.run ?? runCupsCommand;
  const readPpd = options.readPpd ?? readCupsPpd;
  /** Each reported paper's keyword, from the last listing. */
  let papers: Map<string, CupsPaperChoice> | null = null;
  /** Each printer's setting ids, from the last listing. */
  let settings: Map<string, Set<string>> | null = null;

  async function details(name: string, enabled: boolean): Promise<CupsQueueDetails> {
    const queue = { name, enabled };
    // One queue's failure costs that queue its details, not the listing: the others are still reported.
    const [attributes, ppdText] = await Promise.all([
      run('lpoptions', ['-p', name])
        .then(parseLpoptions)
        .catch(() => new Map<string, string>()),
      readPpd(name),
    ]);
    if (ppdText) {
      const ppd = parsePpd(ppdText);
      return { queue, attributes, options: ppd.options, ppd };
    }
    const listed = await run('lpoptions', ['-p', name, '-l'])
      .then(parseLpoptionsList)
      .catch(() => new Map());
    return { queue, attributes, options: listed, ppd: null };
  }

  return {
    async list() {
      let queues: ReturnType<typeof parseLpstatPrinters>;
      let defaultName: string | null;
      try {
        const [printersOutput, defaultOutput] = await Promise.all([
          run('lpstat', ['-p']).catch((error: unknown) => {
            // "No destinations added." is a computer with CUPS and no printers yet: an empty list, not a failure.
            if (error instanceof CupsCommandError && /no destinations added/iu.test(error.stderr)) return '';
            throw error;
          }),
          run('lpstat', ['-d']).catch(() => ''),
        ]);
        queues = parseLpstatPrinters(printersOutput);
        defaultName = parseLpstatDefault(defaultOutput);
      } catch (error) {
        if (error instanceof CupsCommandError && error.missing) {
          throw new Error(
            'CUPS is not installed on this computer (there is no "lpstat"). Install the "cups" package, or set PRINT_AGENT_DRIVER=fake.',
          );
        }
        throw new Error(`CUPS could not be asked for its printers — ${detailOf(error)}`);
      }
      const all = await Promise.all(
        queues.filter((queue) => !excluded.includes(queue.name)).map((queue) => details(queue.name, queue.enabled)),
      );
      const report = toCupsReport(all, defaultName, excluded);
      if (report.skipped.length > 0) options.onSkipped?.(report.skipped);
      papers = report.choices;
      settings = new Map(
        report.printers.map((printer) => [
          printer.name,
          new Set([...printer.settings.mediaTypes, ...printer.settings.qualities].map((option) => option.id)),
        ]),
      );
      return report.printers;
    },

    async print(request) {
      const wanted = [request.mediaType, request.quality].filter((id): id is string => typeof id === 'string');
      const needsListing =
        (request.paper && !papers?.has(paperKey(request.printerName, request.paper.name))) ||
        wanted.some((id) => !settings?.get(request.printerName)?.has(id));
      // A job can arrive before the first listing has finished, or name a paper or setting added since.
      if (needsListing) await this.list();

      const args = ['-d', request.printerName, '-n', String(request.copies), '-o', 'print-scaling=none'];
      if (request.paper) {
        const choice = papers?.get(paperKey(request.printerName, request.paper.name));
        if (!choice) {
          throw new Error(
            `CUPS does not list the paper "${request.paper.name}" for "${request.printerName}" any more.`,
          );
        }
        args.push('-o', `${choice.option}=${choice.keyword}`);
      }
      for (const id of wanted) {
        const parsed = parseCupsSettingId(id);
        if (!parsed || !settings?.get(request.printerName)?.has(id)) {
          throw new Error(`"${request.printerName}" does not offer the setting "${id}" any more.`);
        }
        args.push('-o', `${parsed.option}=${parsed.keyword}`);
      }
      args.push(request.file);
      try {
        await run('lp', args);
      } catch (error) {
        throw new Error(`CUPS would not take the job for "${request.printerName}" — ${detailOf(error)}`);
      }
    },

    /*
     * ⚠ ONE JOB PER COPY, each `-o raw`. Raw bytes skip every filter, and
     * whether the backend then repeats them for `-n` depends on the backend;
     * a receipt printer printing one where three were asked is a till short
     * two slips. Sent in order, so the copies come out one after the other.
     */
    async printRaw(request) {
      for (let copy = 0; copy < request.copies; copy += 1) {
        try {
          await run('lp', ['-d', request.printerName, '-o', 'raw', request.file]);
        } catch (error) {
          throw new Error(`The receipt could not be sent to "${request.printerName}" — ${detailOf(error)}`);
        }
      }
    },
  };
}
