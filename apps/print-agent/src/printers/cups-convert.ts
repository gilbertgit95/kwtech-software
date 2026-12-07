import {
  PRINT_PAPERS_MAX,
  PRINT_PRINTERS_MAX,
  type PrintMargins,
  type PrintPaper,
  type PrintPrinterStatus,
  type PrintReportedPrinter,
  type PrintSettingOption,
  preparePapers,
  prepareReportedPrinters,
} from '@kwtech/module-print';
import { paperKey } from './convert.js';

/**
 * CUPS's own words about its printers, as the report the server takes (#300).
 *
 * Pure, and where the tests point, as `convert.ts` is for Windows: the
 * commands' output and the printer's description file (PPD) go in as text,
 * and nothing here runs a program.
 *
 * ⚠ NO BRAND, MODEL OR PRINTER NAME APPEARS IN THIS FILE, AND NONE MAY. What
 * differs between printers comes from what CUPS reports about each one. The
 * only declared lists are the option NAMES drivers use for "paper type" and
 * "quality" (`CUPS_MEDIA_TYPE_OPTIONS`, `CUPS_QUALITY_OPTIONS`), because
 * drivers do not agree on them; their CHOICES are always the driver's own.
 * A printer that uses neither name still lists and prints, with no settings.
 */

/** Hundredths of a millimetre in one PostScript point (1/72 in): what a PPD measures in. */
const HUNDREDTHS_MM_PER_POINT = 2540 / 72;

/** Hundredths of a millimetre in one inch and in one millimetre, for PWG media names. */
const HUNDREDTHS_MM_PER_UNIT = { in: 2540, mm: 100 } as const;

/**
 * The option names drivers give the KIND of paper in the tray, most specific
 * first; a printer's FIRST match is the one offered.
 *
 * `MediaType` is the PPD specification's own and what Gutenprint, Epson's
 * ESC/P-R and CUPS's driverless PPDs use; `cupsMediaType` is CUPS's raster
 * drivers'; `media-type` is the IPP attribute a queue without a PPD exposes.
 */
export const CUPS_MEDIA_TYPE_OPTIONS: readonly string[] = ['MediaType', 'cupsMediaType', 'media-type'];

/**
 * The option names drivers give "how carefully to print", most specific first.
 *
 * `cupsPrintQuality` is what CUPS writes in driverless (IPP Everywhere) PPDs;
 * `print-quality` the IPP attribute; `StpQuality` Gutenprint's, which drives
 * hundreds of models; `Quality`, `PrintQuality` and `OutputMode` are makers'
 * PPD names; `Resolution` the PPD specification's, and last, because on a
 * driver that has a quality option too it is the coarser of the two (a
 * Gutenprint queue offers both: Draft, Standard, High… and ten dpi numbers).
 */
export const CUPS_QUALITY_OPTIONS: readonly string[] = [
  'cupsPrintQuality',
  'print-quality',
  'StpQuality',
  'Quality',
  'PrintQuality',
  'OutputMode',
  'Resolution',
];

/** The PPD option that names the paper's size. Every PPD has it (PPD spec 4.3, required). */
const PAGE_SIZE_OPTION = 'PageSize';

// ─── lpstat ───────────────────────────────────────────────────────────────────

/** One queue as `lpstat -p` lists it. */
export interface CupsQueueLine {
  name: string;
  /** Whether the queue is accepting work: `disabled` is a queue an administrator (or an error) stopped. */
  enabled: boolean;
}

/**
 * The queues from `lpstat -p`, run in the C locale.
 *
 * ```
 * printer L5290 is idle.  enabled since Mon 07 Dec 2026 09:12:01 AM
 * printer Receipt disabled since Mon 07 Dec 2026 09:12:01 AM -
 * 	Paused
 * ```
 *
 * ⚠ ONLY THE C LOCALE IS READ. `lpstat` translates "printer", "is idle",
 * "disabled" into the computer's language; the driver runs it with
 * `LC_ALL=C` so a Filipino or German desktop is read the same. A queue name
 * has no spaces in CUPS, so the second word is the whole name.
 */
export function parseLpstatPrinters(output: string): CupsQueueLine[] {
  const queues: CupsQueueLine[] = [];
  for (const line of output.split('\n')) {
    const match = /^printer (\S+) (.*)$/u.exec(line);
    if (!match?.[1]) continue;
    queues.push({ name: match[1], enabled: !/^disabled\b/u.test(match[2] ?? '') });
  }
  return queues;
}

/** The default queue's name from `lpstat -d`, or null for "no system default destination". */
export function parseLpstatDefault(output: string): string | null {
  const match = /^system default destination: (\S+)/mu.exec(output);
  return match?.[1] ?? null;
}

// ─── lpoptions -p <queue> ─────────────────────────────────────────────────────

/**
 * `lpoptions -p <queue>`'s one line of `key=value` pairs, as a map.
 *
 * ```
 * device-uri=usb://EPSON/L121?serial=X printer-make-and-model='Epson L121 Series' printer-location printer-state=3
 * ```
 *
 * Values with spaces are single- or double-quoted, a backslash escapes the
 * next character, and a key with no `=` is present and empty. That is how
 * CUPS writes them (`cupsGetOption`'s inverse); nothing else is assumed.
 */
export function parseLpoptions(output: string): Map<string, string> {
  const values = new Map<string, string>();
  let index = 0;
  const text = output.trim();
  while (index < text.length) {
    while (index < text.length && /\s/u.test(text[index] ?? '')) index += 1;
    if (index >= text.length) break;
    let key = '';
    while (index < text.length && text[index] !== '=' && !/\s/u.test(text[index] ?? '')) {
      key += text[index];
      index += 1;
    }
    if (text[index] !== '=') {
      if (key) values.set(key, '');
      continue;
    }
    index += 1;
    let value = '';
    let quote: string | null = null;
    while (index < text.length) {
      const char = text[index] ?? '';
      if (char === '\\' && index + 1 < text.length) {
        value += text[index + 1];
        index += 2;
        continue;
      }
      if (quote) {
        if (char === quote) quote = null;
        else value += char;
        index += 1;
        continue;
      }
      if (char === "'" || char === '"') {
        quote = char;
        index += 1;
        continue;
      }
      if (/\s/u.test(char)) break;
      value += char;
      index += 1;
    }
    if (key) values.set(key, value);
  }
  return values;
}

/**
 * The queue's state as one of four words, from IPP's own attributes.
 *
 * ⚠ READ BY IPP'S RULES, NOT BY A LIST OF REASONS. RFC 8011 §5.4.12 ends every
 * reason in `-report`, `-warning` or `-error` (or none, which is an error); a
 * warning — low ink, `media-low` — still prints, so it is `ready`, as low ink
 * is on Windows. `offline-report` is the one report that means nothing will
 * print, and `paused` is a queue an administrator stopped.
 */
export function cupsStatus(
  options: ReadonlyMap<string, string>,
  queue: Pick<CupsQueueLine, 'enabled'>,
): PrintPrinterStatus {
  const reasons = (options.get('printer-state-reasons') ?? '')
    .split(',')
    .map((reason) => reason.trim())
    .filter((reason) => reason !== '' && reason !== 'none');
  if (reasons.some((reason) => reason === 'offline-report' || reason === 'offline')) return 'offline';
  if (!queue.enabled || options.get('printer-is-accepting-jobs') === 'false') return 'error';
  if (reasons.some((reason) => reason === 'paused' || isErrorReason(reason))) return 'error';
  // 3 idle, 4 processing, 5 stopped (RFC 8011 §5.4.11).
  switch (options.get('printer-state')) {
    case '3':
    case '4':
      return 'ready';
    case '5':
      return 'error';
    default:
      // Not said, or not a state IPP defines: unknown, never a guess.
      return 'unknown';
  }
}

function isErrorReason(reason: string): boolean {
  if (reason.endsWith('-error')) return true;
  // A reason with no suffix is an error (RFC 8011 §5.4.12): `media-jam`, `door-open`.
  return !reason.endsWith('-report') && !reason.endsWith('-warning');
}

// ─── The PPD ──────────────────────────────────────────────────────────────────

/** One choice of one PPD option. */
export interface PpdChoice {
  /** The keyword a job names: `A4`, `PLATINA`, `High`. */
  keyword: string;
  /** What the driver calls it for a person, or the keyword where it gave none. */
  label: string;
}

/** One option the PPD offers in its user interface (`*OpenUI`). */
export interface PpdOption {
  keyword: string;
  label: string;
  choices: PpdChoice[];
  /** The `*Default…` choice, or null. */
  defaultChoice: string | null;
}

/** What a PPD says, as far as this agent needs it. */
export interface PpdDescription {
  /** `*ModelName` / `*NickName`: what the queue's driver is. */
  modelName: string | null;
  options: Map<string, PpdOption>;
  /** `*PaperDimension`: width and height in points, by PageSize keyword. */
  dimensions: Map<string, { width: number; height: number }>;
  /** `*ImageableArea`: lower-left x, y and upper-right x, y in points from the paper's lower left. */
  areas: Map<string, { llx: number; lly: number; urx: number; ury: number }>;
}

/**
 * A PPD's text, read for options, paper sizes and printable areas (Adobe PPD
 * specification 4.3; CUPS's own PPDs follow it).
 *
 * ⚠ A QUOTED VALUE MAY SPAN LINES — a page size's PostScript, a JCL string —
 * and a line inside one that starts with `*` is NOT a keyword. Those lines are
 * skipped until the closing quote, or a paper's PostScript would be read as
 * options.
 *
 * Translation strings may hold `<hex>` bytes (spec 3.5); they are decoded as
 * Latin-1, which is what a PPD without `*LanguageEncoding: UTF-8` is.
 */
export function parsePpd(text: string): PpdDescription {
  const description: PpdDescription = {
    modelName: null,
    options: new Map(),
    dimensions: new Map(),
    areas: new Map(),
  };
  const defaults = new Map<string, string>();
  let insideQuote = false;
  let nickName: string | null = null;
  for (const rawLine of text.split(/\r?\n|\r/u)) {
    if (insideQuote) {
      if (rawLine.includes('"')) insideQuote = false;
      continue;
    }
    const line = rawLine.trimEnd();
    if (!line.startsWith('*') || line.startsWith('*%')) continue;
    // `*Keyword Option/Translation: value` or `*Keyword: value`.
    const match = /^\*([^\s:]+)(?:\s+([^:/]+?)(?:\/([^:]*))?)?:\s*(.*)$/u.exec(line);
    if (!match?.[1]) continue;
    const keyword = match[1];
    const choice = match[2]?.trim() ?? null;
    const translation = match[3] ?? null;
    const value = match[4] ?? '';
    if ((value.match(/"/gu)?.length ?? 0) % 2 === 1) insideQuote = true;

    if (keyword === 'OpenUI' || keyword === 'JCLOpenUI') {
      // `*OpenUI *MediaType/Media Type: PickOne`: the option is in the "choice" slot, with its star.
      const name = choice?.replace(/^\*/u, '');
      if (!name) continue;
      description.options.set(name, {
        keyword: name,
        label: decodeTranslation(translation) ?? name,
        choices: [],
        defaultChoice: null,
      });
      continue;
    }
    if (keyword === 'ModelName' && choice === null) {
      description.modelName = unquote(value);
      continue;
    }
    if (keyword === 'NickName' && choice === null) {
      nickName = unquote(value);
      continue;
    }
    if (keyword.startsWith('Default') && choice === null) {
      defaults.set(keyword.slice('Default'.length), value.trim());
      continue;
    }
    if (choice === null) continue;
    if (keyword === 'PaperDimension') {
      const numbers = numbersIn(value, 2);
      if (numbers) {
        const [width, height] = numbers as [number, number];
        description.dimensions.set(choice, { width, height });
      }
      continue;
    }
    if (keyword === 'ImageableArea') {
      const numbers = numbersIn(value, 4);
      if (numbers) {
        const [llx, lly, urx, ury] = numbers as [number, number, number, number];
        description.areas.set(choice, { llx, lly, urx, ury });
      }
      continue;
    }
    const option = description.options.get(keyword);
    if (!option || option.choices.some((existing) => existing.keyword === choice)) continue;
    option.choices.push({ keyword: choice, label: decodeTranslation(translation) ?? choice });
  }
  for (const [name, option] of description.options) {
    const chosen = defaults.get(name);
    option.defaultChoice = chosen && option.choices.some((entry) => entry.keyword === chosen) ? chosen : null;
  }
  // The NickName is what CUPS shows as the queue's driver; ModelName is the fallback.
  description.modelName = nickName ?? description.modelName;
  return description;
}

/** The text trimmed, or null when nothing is left: an empty value is no value. */
function nonEmpty(value: string | undefined): string | null {
  const text = value?.trim() ?? '';
  return text === '' ? null : text;
}

function unquote(value: string): string | null {
  const text = value
    .trim()
    .replace(/^"(.*)"$/u, '$1')
    .trim();
  return text === '' ? null : text;
}

function numbersIn(value: string, count: number): number[] | null {
  const numbers = (unquote(value) ?? '')
    .split(/\s+/u)
    .filter((part) => part !== '')
    .map(Number);
  return numbers.length === count && numbers.every(Number.isFinite) ? numbers : null;
}

/** A translation string with its `<hex>` bytes decoded. Null when there is none. */
function decodeTranslation(value: string | null): string | null {
  if (value === null) return null;
  const decoded = value
    .replace(/<([0-9A-Fa-f\s]+)>/gu, (_whole, hex: string) => {
      const digits = hex.replace(/\s/gu, '');
      let out = '';
      for (let i = 0; i + 1 < digits.length; i += 2)
        out += String.fromCharCode(Number.parseInt(digits.slice(i, i + 2), 16));
      return out;
    })
    .trim();
  return decoded === '' ? null : decoded;
}

// ─── lpoptions -l (no PPD) ────────────────────────────────────────────────────

/**
 * `lpoptions -p <queue> -l`: each option with its choices, the current one
 * starred. What is left when a queue's PPD cannot be read (a CUPS without
 * PPDs, or one that would not hand it over). It has no labels and no sizes.
 *
 * ```
 * PageSize/Media Size: Letter *A4 iso_a5_148x210mm Custom.WIDTHxHEIGHT
 * MediaType/Media Type: *stationery photographic-glossy
 * ```
 */
export function parseLpoptionsList(output: string): Map<string, PpdOption> {
  const options = new Map<string, PpdOption>();
  for (const line of output.split('\n')) {
    const match = /^([^\s/:]+)(?:\/([^:]*))?:\s*(.*)$/u.exec(line.trim());
    if (!match?.[1]) continue;
    const choices: PpdChoice[] = [];
    let defaultChoice: string | null = null;
    for (const word of (match[3] ?? '').split(/\s+/u)) {
      if (word === '') continue;
      const keyword = word.replace(/^\*/u, '');
      if (word.startsWith('*')) defaultChoice = keyword;
      if (!choices.some((entry) => entry.keyword === keyword)) choices.push({ keyword, label: keyword });
    }
    options.set(match[1], { keyword: match[1], label: nonEmpty(match[2]) ?? match[1], choices, defaultChoice });
  }
  return options;
}

/**
 * A paper's size from its PWG self-describing name (PWG 5101.1 §5):
 * `iso_a4_210x297mm`, `na_index-4x6_4x6in`, `custom_photo_102x152mm`. The
 * size is IN the name, by the standard, so no table of papers is needed.
 * Null for any other name.
 */
export function pwgMediaSize(keyword: string): { width: number; height: number } | null {
  const match = /^[a-z0-9]+_[a-z0-9.-]+_(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(mm|in)$/u.exec(keyword);
  if (!match?.[1] || !match[2] || !match[3]) return null;
  const unit = HUNDREDTHS_MM_PER_UNIT[match[3] as keyof typeof HUNDREDTHS_MM_PER_UNIT];
  const width = Math.round(Number(match[1]) * unit);
  const height = Math.round(Number(match[2]) * unit);
  return width > 0 && height > 0 ? { width, height } : null;
}

// ─── Papers and settings ──────────────────────────────────────────────────────

/** How a job names one paper to `lp`: the option and the keyword, as the queue listed them. */
export interface CupsPaperChoice {
  option: string;
  keyword: string;
}

/**
 * The unprintable strip at each edge, from a PPD's printable rectangle.
 *
 * ⚠ A PPD MEASURES FROM THE LOWER LEFT, Windows from the upper left: the top
 * margin is the paper's height minus the rectangle's TOP (`ury`). Null when
 * the rectangle is not one — missing, inverted, or larger than the paper —
 * never a made-up zero, which would read as "prints to the edge". A hair over
 * the paper (rounding) is clamped.
 */
export function marginsFromImageableArea(
  area: { llx: number; lly: number; urx: number; ury: number } | undefined,
  width: number,
  height: number,
): PrintMargins | null {
  if (!area || area.urx <= area.llx || area.ury <= area.lly) return null;
  const left = Math.max(Math.round(area.llx * HUNDREDTHS_MM_PER_POINT), 0);
  const bottom = Math.max(Math.round(area.lly * HUNDREDTHS_MM_PER_POINT), 0);
  const right = Math.max(width - Math.round(area.urx * HUNDREDTHS_MM_PER_POINT), 0);
  const top = Math.max(height - Math.round(area.ury * HUNDREDTHS_MM_PER_POINT), 0);
  if (left + right >= width || top + bottom >= height) return null;
  return { top, right, bottom, left };
}

/**
 * The papers one queue offers, each with the keyword a job will name it by.
 *
 * A paper's size is the PPD's `*PaperDimension`, else its PWG name; one with
 * neither is left out, because a paper of unknown size cannot be laid out on.
 * `Custom.*` is the driver's "type a size" slot, not a paper, and is left out
 * as Windows' user-defined slot is (`WINDOWS_USER_PAPER_KIND`). Two choices
 * the driver labels alike are one paper to a person; the first is kept. A
 * paper the server would not take (a roll metres long) is left out alone.
 */
export function cupsPapers(
  options: ReadonlyMap<string, PpdOption>,
  ppd: Pick<PpdDescription, 'dimensions' | 'areas'> | null,
): { papers: PrintPaper[]; choices: Map<string, CupsPaperChoice> } {
  const papers: PrintPaper[] = [];
  const choices = new Map<string, CupsPaperChoice>();
  // A queue with no PPD names its sizes through IPP's `media`, which `lp` takes as `-o media=`.
  const option = options.get(PAGE_SIZE_OPTION) ?? options.get('media');
  if (!option) return { papers, choices };
  for (const choice of option.choices) {
    if (papers.length >= PRINT_PAPERS_MAX) break;
    if (/^custom\b/iu.test(choice.keyword)) continue;
    const points = ppd?.dimensions.get(choice.keyword);
    const size = points
      ? {
          width: Math.round(points.width * HUNDREDTHS_MM_PER_POINT),
          height: Math.round(points.height * HUNDREDTHS_MM_PER_POINT),
        }
      : pwgMediaSize(choice.keyword);
    if (!size || size.width <= 0 || size.height <= 0) continue;
    const name = choice.label.trim();
    if (name === '' || choices.has(name)) continue;
    // ⚠ EACH PAPER THROUGH THE SERVER'S OWN CHECK, here, one at a time: the server refuses a printer
    // over one bad paper, and a roll's "up to 3 m" or a name too long must cost that paper, not the printer.
    const [paper] =
      preparePapers([
        {
          name,
          width: size.width,
          height: size.height,
          margins: marginsFromImageableArea(ppd?.areas.get(choice.keyword), size.width, size.height),
        },
      ]) ?? [];
    if (!paper) continue;
    choices.set(paper.name, { option: option.keyword, keyword: choice.keyword });
    papers.push(paper);
  }
  return { papers, choices };
}

/** A setting's id: the option and the choice, which is how `lp -o option=choice` is built back from it. */
export function cupsSettingId(option: string, keyword: string): string {
  return `${option}:${keyword}`;
}

/**
 * An id back to its option and choice, or null for anything that is not one.
 * Option names have no colon (PPD spec 5.2), so the first colon splits.
 */
export function parseCupsSettingId(id: string): { option: string; keyword: string } | null {
  const at = id.indexOf(':');
  if (at <= 0 || at === id.length - 1) return null;
  return { option: id.slice(0, at), keyword: id.slice(at + 1) };
}

/** The first of `names` this queue offers with more than one choice: one choice is no choice. */
function firstOffered(options: ReadonlyMap<string, PpdOption>, names: readonly string[]): PpdOption | null {
  for (const name of names) {
    const option = options.get(name);
    if (option && option.choices.length > 1) return option;
  }
  return null;
}

function toSetting(option: PpdOption | null): { list: PrintSettingOption[]; current: string | null } {
  if (!option) return { list: [], current: null };
  return {
    list: option.choices.map((choice) => ({
      id: cupsSettingId(option.keyword, choice.keyword),
      label: choice.label,
    })),
    current: option.defaultChoice ? cupsSettingId(option.keyword, option.defaultChoice) : null,
  };
}

/**
 * The paper types and qualities one queue offers, under whatever option names
 * its driver uses (`CUPS_MEDIA_TYPE_OPTIONS`, `CUPS_QUALITY_OPTIONS`). An
 * option under another name is not guessed at: the setting is empty, which
 * the web app shows as "as the printer is set".
 */
export function cupsSettings(options: ReadonlyMap<string, PpdOption>) {
  const media = toSetting(firstOffered(options, CUPS_MEDIA_TYPE_OPTIONS));
  const quality = toSetting(firstOffered(options, CUPS_QUALITY_OPTIONS));
  return { mediaTypes: media.list, mediaType: media.current, qualities: quality.list, quality: quality.current };
}

// ─── The report ───────────────────────────────────────────────────────────────

/** Everything learned about one queue, before it is checked. */
export interface CupsQueueDetails {
  queue: CupsQueueLine;
  /** `lpoptions -p <queue>`. */
  attributes: ReadonlyMap<string, string>;
  /** The PPD's options, else `lpoptions -l`'s. */
  options: ReadonlyMap<string, PpdOption>;
  ppd: PpdDescription | null;
}

/**
 * Every queue CUPS listed, as a report the server will accept.
 *
 * ⚠ EACH PRINTER IS PUT THROUGH THE SERVER'S OWN CHECK and LEFT OUT if it
 * fails, as on Windows (`toReport`): one queue's nonsense must not hide the
 * others. `choices` maps each reported paper (by the name the server was
 * given, which a job comes back naming) to the keyword `lp` is given.
 */
export function toCupsReport(
  queues: readonly CupsQueueDetails[],
  defaultName: string | null,
  excluded: readonly string[] = [],
): { printers: PrintReportedPrinter[]; skipped: string[]; choices: Map<string, CupsPaperChoice> } {
  const printers: PrintReportedPrinter[] = [];
  const skipped: string[] = [];
  const choices = new Map<string, CupsPaperChoice>();
  for (const details of queues) {
    const name = details.queue.name;
    if (excluded.includes(name)) continue;
    if (printers.length >= PRINT_PRINTERS_MAX) {
      skipped.push(name);
      continue;
    }
    const papers = cupsPapers(details.options, details.ppd);
    const candidate = {
      name,
      driver: nonEmpty(details.attributes.get('printer-make-and-model')) ?? details.ppd?.modelName ?? '',
      isDefault: name === defaultName,
      status: cupsStatus(details.attributes, details.queue),
      papers: papers.papers,
      settings: cupsSettings(details.options),
    };
    const checked = prepareReportedPrinters([candidate]);
    const [printer] = 'refused' in checked ? [] : checked.printers;
    if (!printer) {
      skipped.push(name);
      continue;
    }
    printers.push(printer);
    for (const paper of printer.papers) {
      const choice = papers.choices.get(paper.name);
      if (choice) choices.set(paperKey(printer.name, paper.name), choice);
    }
  }
  return { printers, skipped, choices };
}
