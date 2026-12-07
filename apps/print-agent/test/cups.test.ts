import { type CupsCommand, CupsCommandError, createCupsDriver } from '../src/printers/cups.js';
import {
  CUPS_MEDIA_TYPE_OPTIONS,
  CUPS_QUALITY_OPTIONS,
  cupsStatus,
  marginsFromImageableArea,
  parseCupsSettingId,
  parseLpoptions,
  parseLpoptionsList,
  parseLpstatDefault,
  parseLpstatPrinters,
  parsePpd,
  pwgMediaSize,
  toCupsReport,
} from '../src/printers/cups-convert.js';

/*
 * Samples in the formats the CUPS documentation and the Adobe PPD
 * specification give. ⚠ Not captured from the shop's printers yet (#300):
 * the kinds of queue are what matters — a maker's PPD, a driverless one, a
 * raw queue, and one with options this agent does not know.
 */

/** `lpstat -p`, C locale. */
const LPSTAT_P = `printer Epson_L121 is idle.  enabled since Mon 07 Dec 2026 09:12:01 AM
printer L5290 now printing L5290-12.  enabled since Mon 07 Dec 2026 09:14:30 AM
printer Receipt disabled since Mon 07 Dec 2026 09:15:00 AM -
	Paused
printer Odd is idle.  enabled since Mon 07 Dec 2026 09:16:00 AM
`;

/** A maker's PPD, in the shape Epson's ESC/P-R driver writes (abridged). */
const MAKER_PPD = `*PPD-Adobe: "4.3"
*% A comment: *PageSize Fake/Fake: "not a paper"
*ModelName: "EPSON L120 Series"
*NickName: "Epson L120 Series, ESC/P-R 1.6"
*OpenUI *PageSize/Paper Size: PickOne
*OrderDependency: 10 AnySetup *PageSize
*DefaultPageSize: A4
*PageSize A4/A4 210 x 297 mm: "<</PageSize[595 842]/ImagingBBox null>>setpagedevice"
*PageSize 4x6/10 x 15 cm (4 x 6 in): "<</PageSize[288 432]
/ImagingBBox null>>setpagedevice
*PageSize Bogus/Bogus: nothing"
*End
*PageSize Letter/Letter 8 1/2 x 11 in: "<</PageSize[612 792]>>setpagedevice"
*PageSize Custom.WIDTHxHEIGHT/Custom: ""
*PageSize NoSize/A paper with no dimension: ""
*CloseUI: *PageSize
*OpenUI *MediaType/Media Type: PickOne
*DefaultMediaType: PLAIN
*MediaType PLAIN/Plain Paper: ""
*MediaType PGPP/Premium Glossy<20>Photo Paper: ""
*CloseUI: *MediaType
*OpenUI *Quality/Print Quality: PickOne
*DefaultQuality: NORMAL
*Quality DRAFT/Draft: ""
*Quality NORMAL/Standard: ""
*Quality HIGH/High: ""
*CloseUI: *Quality
*OpenUI *Resolution/Resolution: PickOne
*DefaultResolution: 360x360dpi
*Resolution 360x360dpi/360 dpi: ""
*Resolution 720x720dpi/720 dpi: ""
*CloseUI: *Resolution
*PaperDimension A4/A4 210 x 297 mm: "595 842"
*ImageableArea A4/A4 210 x 297 mm: "8.5 8.5 586.5 833.5"
*PaperDimension 4x6/10 x 15 cm (4 x 6 in): "288 432"
*ImageableArea 4x6/10 x 15 cm (4 x 6 in): "0 0 288 432"
*PaperDimension Letter/Letter 8 1/2 x 11 in: "612 792"
*ImageableArea Letter/Letter 8 1/2 x 11 in: "700 10 10 700"
`;

/** A driverless (IPP Everywhere) queue's PPD, as CUPS generates it (abridged). */
const DRIVERLESS_PPD = `*PPD-Adobe: "4.3"
*NickName: "EPSON L5290 Series, driverless, cups-filters 2.0"
*OpenUI *PageSize: PickOne
*DefaultPageSize: A4
*PageSize A4: ""
*PageSize 4x6.Borderless/4 x 6″ (Borderless): ""
*CloseUI: *PageSize
*OpenUI *MediaType/Media Type: PickOne
*DefaultMediaType: Stationery
*MediaType Stationery/Plain Paper: ""
*MediaType PhotographicGlossy/Glossy Photo Paper: ""
*CloseUI: *MediaType
*OpenUI *cupsPrintQuality/Print Quality: PickOne
*DefaultcupsPrintQuality: Normal
*cupsPrintQuality Draft/Draft: ""
*cupsPrintQuality Normal/Normal: ""
*cupsPrintQuality High/High: ""
*CloseUI: *cupsPrintQuality
*PaperDimension A4: "595.28 841.89"
*ImageableArea A4: "8.5 8.5 586.78 833.39"
*PaperDimension 4x6.Borderless: "288 432"
*ImageableArea 4x6.Borderless: "0 0 288 432"
`;

/** A queue whose driver names its settings in words this agent does not know. */
const ODD_PPD = `*PPD-Adobe: "4.3"
*NickName: "Generic PCL Laser"
*OpenUI *PageSize/Size: PickOne
*DefaultPageSize: A4
*PageSize A4/A4: ""
*CloseUI: *PageSize
*OpenUI *PaperKind/Paper Kind: PickOne
*PaperKind Plain/Plain: ""
*PaperKind Thick/Thick: ""
*CloseUI: *PaperKind
*OpenUI *cupsPrintQuality/Quality: PickOne
*DefaultcupsPrintQuality: Normal
*cupsPrintQuality Normal/Normal: ""
*CloseUI: *cupsPrintQuality
*PaperDimension A4/A4: "595 842"
`;

const LPOPTIONS: Record<string, string> = {
  Epson_L121:
    "copies=1 device-uri=usb://EPSON/L121?serial=X finishings=3 printer-info='Epson L121' printer-is-accepting-jobs=true printer-location printer-make-and-model='Epson L120 Series, ESC/P-R 1.6' printer-state=3 printer-state-reasons=marker-supply-low-warning",
  L5290:
    "device-uri=ipp://L5290.local:631/ipp/print printer-is-accepting-jobs=true printer-make-and-model='EPSON L5290 Series' printer-state=4 printer-state-reasons=none",
  Receipt:
    "device-uri=usb://Unknown/Printer printer-is-accepting-jobs=true printer-make-and-model='Local Raw Printer' printer-state=5 printer-state-reasons=paused",
  Odd: "printer-make-and-model='Generic PCL Laser' printer-state=3 printer-state-reasons=none",
};

const PPDS: Record<string, string> = { Epson_L121: MAKER_PPD, L5290: DRIVERLESS_PPD, Odd: ODD_PPD };

/** The fake commands: what each would print, and every call made. */
function cups(overrides: Partial<Record<string, string | Error>> = {}) {
  const calls: Array<{ command: CupsCommand; args: readonly string[] }> = [];
  const driver = createCupsDriver([], {
    run: async (command, args) => {
      calls.push({ command, args });
      const key = `${command} ${args.join(' ')}`;
      const override = overrides[key];
      if (override instanceof Error) throw override;
      if (override !== undefined) return override;
      if (key === 'lpstat -p') return LPSTAT_P;
      if (key === 'lpstat -d') return 'system default destination: L5290\n';
      if (command === 'lpoptions' && args.length === 2) return LPOPTIONS[args[1] ?? ''] ?? '';
      if (command === 'lpoptions') return '';
      if (command === 'lp') return 'request id is X-1 (1 file(s))\n';
      throw new Error(`unexpected ${key}`);
    },
    readPpd: async (queue) => PPDS[queue] ?? null,
  });
  return { driver, calls, lp: () => calls.filter((call) => call.command === 'lp').map((call) => call.args) };
}

describe('reading lpstat', () => {
  it('lists every queue, and which are disabled', () => {
    expect(parseLpstatPrinters(LPSTAT_P)).toEqual([
      { name: 'Epson_L121', enabled: true },
      { name: 'L5290', enabled: true },
      { name: 'Receipt', enabled: false },
      { name: 'Odd', enabled: true },
    ]);
  });

  it('reads the default, and none when there is none', () => {
    expect(parseLpstatDefault('system default destination: L5290\n')).toBe('L5290');
    expect(parseLpstatDefault('no system default destination\n')).toBeNull();
  });
});

describe('reading lpoptions', () => {
  it('reads quoted values, escapes and keys with no value', () => {
    const values = parseLpoptions(
      `a=1 b='two words' c="three \\"quoted\\"" d e=back\\ slash printer-make-and-model='Epson L121'`,
    );
    expect(Object.fromEntries(values)).toEqual({
      a: '1',
      b: 'two words',
      c: 'three "quoted"',
      d: '',
      e: 'back slash',
      'printer-make-and-model': 'Epson L121',
    });
  });

  it('reads -l: choices, the current one starred, and the label', () => {
    const options = parseLpoptionsList(
      'PageSize/Media Size: Letter *iso_a4_210x297mm Custom.WIDTHxHEIGHT\nmedia-type: *stationery photographic-glossy\n',
    );
    expect(options.get('PageSize')).toEqual({
      keyword: 'PageSize',
      label: 'Media Size',
      defaultChoice: 'iso_a4_210x297mm',
      choices: [
        { keyword: 'Letter', label: 'Letter' },
        { keyword: 'iso_a4_210x297mm', label: 'iso_a4_210x297mm' },
        { keyword: 'Custom.WIDTHxHEIGHT', label: 'Custom.WIDTHxHEIGHT' },
      ],
    });
    expect(options.get('media-type')?.label).toBe('media-type');
  });
});

describe('a printer’s state', () => {
  const ready = { enabled: true };
  it('⚠ prints on a warning (low ink) and stops on an error, by IPP’s suffixes, not a list', () => {
    expect(
      cupsStatus(
        new Map([
          ['printer-state', '3'],
          ['printer-state-reasons', 'marker-supply-low-warning'],
        ]),
        ready,
      ),
    ).toBe('ready');
    expect(
      cupsStatus(
        new Map([
          ['printer-state', '3'],
          ['printer-state-reasons', 'media-empty-error'],
        ]),
        ready,
      ),
    ).toBe('error');
    // No suffix is an error (RFC 8011).
    expect(
      cupsStatus(
        new Map([
          ['printer-state', '3'],
          ['printer-state-reasons', 'media-jam'],
        ]),
        ready,
      ),
    ).toBe('error');
    expect(
      cupsStatus(
        new Map([
          ['printer-state', '4'],
          ['printer-state-reasons', 'none'],
        ]),
        ready,
      ),
    ).toBe('ready');
  });

  it('is offline when the printer reports so, and an error when the queue is stopped or refusing', () => {
    expect(cupsStatus(new Map([['printer-state-reasons', 'offline-report']]), ready)).toBe('offline');
    expect(cupsStatus(new Map([['printer-state', '5']]), ready)).toBe('error');
    expect(cupsStatus(new Map([['printer-state', '3']]), { enabled: false })).toBe('error');
    expect(
      cupsStatus(
        new Map([
          ['printer-is-accepting-jobs', 'false'],
          ['printer-state', '3'],
        ]),
        ready,
      ),
    ).toBe('error');
  });

  it('is unknown, never a guess, when CUPS said nothing it can read', () => {
    expect(cupsStatus(new Map(), ready)).toBe('unknown');
    expect(cupsStatus(new Map([['printer-state', '9']]), ready)).toBe('unknown');
  });
});

describe('reading a PPD', () => {
  const ppd = parsePpd(MAKER_PPD);

  it('reads the options, their labels (hex decoded) and defaults', () => {
    expect(ppd.options.get('MediaType')).toEqual({
      keyword: 'MediaType',
      label: 'Media Type',
      defaultChoice: 'PLAIN',
      choices: [
        { keyword: 'PLAIN', label: 'Plain Paper' },
        { keyword: 'PGPP', label: 'Premium Glossy Photo Paper' },
      ],
    });
    expect(ppd.modelName).toBe('Epson L120 Series, ESC/P-R 1.6');
  });

  it('⚠ skips the lines inside a quoted value that spans lines, and comments', () => {
    const sizes = ppd.options.get('PageSize')?.choices.map((choice) => choice.keyword);
    expect(sizes).toEqual(['A4', '4x6', 'Letter', 'Custom.WIDTHxHEIGHT', 'NoSize']);
  });

  it('reads paper dimensions and printable areas in points', () => {
    expect(ppd.dimensions.get('A4')).toEqual({ width: 595, height: 842 });
    expect(ppd.areas.get('A4')).toEqual({ llx: 8.5, lly: 8.5, urx: 586.5, ury: 833.5 });
  });
});

describe('papers', () => {
  it('⚠ measures margins from the LOWER left, and refuses a rectangle that is not one', () => {
    // A4 in hundredths of a mm: 595 pt = 20990, 842 pt = 29704.
    expect(marginsFromImageableArea({ llx: 8.5, lly: 17, urx: 586.5, ury: 833.5 }, 20990, 29704)).toEqual({
      left: 300,
      bottom: 600,
      right: 300,
      top: 300,
    });
    expect(marginsFromImageableArea({ llx: 700, lly: 10, urx: 10, ury: 700 }, 21590, 27940)).toBeNull();
    expect(marginsFromImageableArea(undefined, 21000, 29700)).toBeNull();
  });

  it('reads a size from a PWG self-describing name, and nothing from any other', () => {
    expect(pwgMediaSize('iso_a4_210x297mm')).toEqual({ width: 21000, height: 29700 });
    expect(pwgMediaSize('na_index-4x6_4x6in')).toEqual({ width: 10160, height: 15240 });
    expect(pwgMediaSize('oe_photo-l_3.5x5in')).toEqual({ width: 8890, height: 12700 });
    expect(pwgMediaSize('A4')).toBeNull();
  });
});

describe('a setting’s id', () => {
  it('round-trips the option and the choice, splitting at the first colon', () => {
    expect(parseCupsSettingId('MediaType:PGPP')).toEqual({ option: 'MediaType', keyword: 'PGPP' });
    expect(parseCupsSettingId('Resolution:720x720dpi')).toEqual({ option: 'Resolution', keyword: '720x720dpi' });
    expect(parseCupsSettingId('nope')).toBeNull();
    expect(parseCupsSettingId(':x')).toBeNull();
  });

  it('declares the option names drivers use, and no brand', () => {
    for (const name of [...CUPS_MEDIA_TYPE_OPTIONS, ...CUPS_QUALITY_OPTIONS]) {
      expect(name).not.toMatch(/epson|canon|hp|brother|xprinter/iu);
    }
  });
});

describe('listing CUPS printers', () => {
  it('reports a maker’s PPD queue: papers with sizes and margins, its paper types and qualities', async () => {
    const { driver } = cups();
    const printers = await driver.list();
    const l121 = printers.find((printer) => printer.name === 'Epson_L121');
    expect(l121).toMatchObject({
      driver: 'Epson L120 Series, ESC/P-R 1.6',
      isDefault: false,
      status: 'ready',
    });
    // Custom and the paper with no size are left out; the bad rectangle reads as "not reported".
    expect(l121?.papers).toEqual([
      {
        name: 'A4 210 x 297 mm',
        width: 20990,
        height: 29704,
        margins: { top: 300, right: 300, bottom: 300, left: 300 },
      },
      {
        name: '10 x 15 cm (4 x 6 in)',
        width: 10160,
        height: 15240,
        margins: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      { name: 'Letter 8 1/2 x 11 in', width: 21590, height: 27940, margins: null },
    ]);
    // `Quality` comes before `Resolution` in the list, so it is the one offered.
    expect(l121?.settings).toEqual({
      mediaTypes: [
        { id: 'MediaType:PLAIN', label: 'Plain Paper' },
        { id: 'MediaType:PGPP', label: 'Premium Glossy Photo Paper' },
      ],
      mediaType: 'MediaType:PLAIN',
      qualities: [
        { id: 'Quality:DRAFT', label: 'Draft' },
        { id: 'Quality:NORMAL', label: 'Standard' },
        { id: 'Quality:HIGH', label: 'High' },
      ],
      quality: 'Quality:NORMAL',
    });
  });

  it('reports a driverless queue, the default, with CUPS’s own option names', async () => {
    const { driver } = cups();
    const l5290 = (await driver.list()).find((printer) => printer.name === 'L5290');
    expect(l5290).toMatchObject({ isDefault: true, status: 'ready', driver: 'EPSON L5290 Series' });
    expect(l5290?.papers.map((paper) => paper.name)).toEqual(['A4', '4 x 6″ (Borderless)']);
    expect(l5290?.settings.qualities.map((option) => option.id)).toEqual([
      'cupsPrintQuality:Draft',
      'cupsPrintQuality:Normal',
      'cupsPrintQuality:High',
    ]);
  });

  it('reports a raw receipt queue with no PPD and no papers, stopped', async () => {
    const { driver } = cups();
    const receipt = (await driver.list()).find((printer) => printer.name === 'Receipt');
    expect(receipt).toMatchObject({ status: 'error', papers: [], driver: 'Local Raw Printer' });
    expect(receipt?.settings).toEqual({ mediaTypes: [], mediaType: null, qualities: [], quality: null });
  });

  it('⚠ still lists and prints an unknown printer, offering none of the settings it cannot place', async () => {
    const { driver, lp } = cups();
    const odd = (await driver.list()).find((printer) => printer.name === 'Odd');
    // `PaperKind` is not a known name; a quality with one choice is no choice.
    expect(odd?.settings).toEqual({ mediaTypes: [], mediaType: null, qualities: [], quality: null });
    expect(odd?.papers.map((paper) => paper.name)).toEqual(['A4']);
    await driver.print({ file: '/tmp/job.pdf', printerName: 'Odd', paper: null, copies: 1 });
    expect(lp()).toEqual([['-d', 'Odd', '-n', '1', '-o', 'print-scaling=none', '/tmp/job.pdf']]);
  });

  it('falls back to lpoptions -l, sizes from PWG names, when there is no PPD', async () => {
    const { driver } = cups({
      'lpstat -p': 'printer NoPpd is idle.  enabled since today\n',
      'lpoptions -p NoPpd': "printer-make-and-model='Some printer' printer-state=3",
      'lpoptions -p NoPpd -l':
        'media/Media: *iso_a4_210x297mm na_index-4x6_4x6in roll_max_80x3276.7mm odd-name\nprint-quality: 3 *4 5\n',
    });
    const [printer] = await driver.list();
    expect(printer?.papers.map((paper) => [paper.name, paper.width, paper.height, paper.margins])).toEqual([
      ['iso_a4_210x297mm', 21000, 29700, null],
      ['na_index-4x6_4x6in', 10160, 15240, null],
    ]);
    // The 3 m roll is past what the server takes: that paper is left out, the printer is not.
    expect(printer?.settings.qualities.map((option) => option.id)).toEqual([
      'print-quality:3',
      'print-quality:4',
      'print-quality:5',
    ]);
  });

  it('leaves out excluded queues without asking about them', async () => {
    const calls: string[] = [];
    const driver = createCupsDriver(['Odd'], {
      run: async (command, args) => {
        calls.push(`${command} ${args.join(' ')}`);
        return command === 'lpstat' && args[0] === '-p' ? LPSTAT_P : '';
      },
      readPpd: async () => null,
    });
    const names = (await driver.list()).map((printer) => printer.name);
    expect(names).not.toContain('Odd');
    expect(calls.some((call) => call.includes('Odd'))).toBe(false);
  });

  it('is an empty list on a computer with CUPS and no printers yet', async () => {
    const { driver } = cups({
      'lpstat -p': new CupsCommandError('lpstat: No destinations added.', 'lpstat: No destinations added.', false),
      'lpstat -d': 'no system default destination\n',
    });
    expect(await driver.list()).toEqual([]);
  });

  it('says CUPS is not installed when there is no lpstat, and what to do', async () => {
    const { driver } = cups({ 'lpstat -p': new CupsCommandError('spawn lpstat ENOENT', '', true) });
    await expect(driver.list()).rejects.toThrow('CUPS is not installed on this computer');
  });

  it('says why when the scheduler does not answer', async () => {
    const { driver } = cups({
      'lpstat -p': new CupsCommandError(
        'lpstat: Scheduler is not running.',
        'lpstat: Scheduler is not running.',
        false,
      ),
    });
    await expect(driver.list()).rejects.toThrow('CUPS could not be asked for its printers — Scheduler is not running.');
  });

  it('keeps the other printers when one cannot be described', () => {
    const report = toCupsReport(
      [
        {
          queue: { name: 'Good', enabled: true },
          attributes: new Map(),
          options: parsePpd(ODD_PPD).options,
          ppd: parsePpd(ODD_PPD),
        },
        { queue: { name: 'x'.repeat(300), enabled: true }, attributes: new Map(), options: new Map(), ppd: null },
      ],
      null,
    );
    expect(report.printers.map((printer) => printer.name)).toEqual(['Good']);
    expect(report.skipped).toEqual(['x'.repeat(300)]);
  });
});

describe('printing through CUPS', () => {
  const PHOTO = { name: '10 x 15 cm (4 x 6 in)', width: 10160, height: 15240, margins: null };

  it('⚠ never scales the page, and names paper, paper type and quality by the queue’s own keywords', async () => {
    const { driver, lp } = cups();
    await driver.list();
    await driver.print({
      file: '/tmp/kw/job.pdf',
      printerName: 'Epson_L121',
      paper: PHOTO,
      copies: 2,
      mediaType: 'MediaType:PGPP',
      quality: 'Quality:HIGH',
    });
    expect(lp()).toEqual([
      [
        '-d',
        'Epson_L121',
        '-n',
        '2',
        '-o',
        'print-scaling=none',
        '-o',
        'PageSize=4x6',
        '-o',
        'MediaType=PGPP',
        '-o',
        'Quality=HIGH',
        '/tmp/kw/job.pdf',
      ],
    ]);
  });

  it('names the paper with media= on a queue with no PPD', async () => {
    const { driver, lp } = cups({
      'lpstat -p': 'printer NoPpd is idle.  enabled since today\n',
      'lpoptions -p NoPpd -l': 'media: *iso_a4_210x297mm\n',
    });
    await driver.print({
      file: '/tmp/job.pdf',
      printerName: 'NoPpd',
      paper: { name: 'iso_a4_210x297mm', width: 21000, height: 29700, margins: null },
      copies: 1,
    });
    expect(lp()[0]).toContain('media=iso_a4_210x297mm');
  });

  it('reads the printers first when a job arrives before the first listing', async () => {
    const { driver, calls, lp } = cups();
    await driver.print({ file: '/tmp/job.pdf', printerName: 'Epson_L121', paper: PHOTO, copies: 1 });
    expect(calls.some((call) => call.command === 'lpstat')).toBe(true);
    expect(lp()[0]).toContain('PageSize=4x6');
  });

  it('⚠ refuses a paper or setting the queue no longer lists, rather than print on whatever is loaded', async () => {
    const { driver, lp } = cups();
    await expect(
      driver.print({
        file: '/tmp/job.pdf',
        printerName: 'Epson_L121',
        paper: { ...PHOTO, name: 'A3' },
        copies: 1,
      }),
    ).rejects.toThrow('CUPS does not list the paper "A3" for "Epson_L121" any more.');
    await expect(
      driver.print({
        file: '/tmp/job.pdf',
        printerName: 'Epson_L121',
        paper: null,
        copies: 1,
        mediaType: 'MediaType:GONE',
      }),
    ).rejects.toThrow('"Epson_L121" does not offer the setting "MediaType:GONE" any more.');
    // A setting from ANOTHER printer is not this one's, even with the same option name.
    await expect(
      driver.print({
        file: '/tmp/job.pdf',
        printerName: 'L5290',
        paper: null,
        copies: 1,
        mediaType: 'MediaType:PGPP',
      }),
    ).rejects.toThrow('does not offer the setting');
    expect(lp()).toEqual([]);
  });

  it('passes on what lp said when CUPS would not take the job', async () => {
    const { driver } = cups({
      'lp -d Odd -n 1 -o print-scaling=none /tmp/job.pdf': new CupsCommandError(
        'lp: The printer or class does not exist.',
        '',
        false,
      ),
    });
    await expect(driver.print({ file: '/tmp/job.pdf', printerName: 'Odd', paper: null, copies: 1 })).rejects.toThrow(
      'CUPS would not take the job for "Odd" — The printer or class does not exist.',
    );
  });

  it('⚠ sends a receipt raw, one job per copy', async () => {
    const { driver, lp } = cups();
    await driver.printRaw({ file: '/tmp/receipt.bin', printerName: 'Receipt', copies: 2 });
    expect(lp()).toEqual([
      ['-d', 'Receipt', '-o', 'raw', '/tmp/receipt.bin'],
      ['-d', 'Receipt', '-o', 'raw', '/tmp/receipt.bin'],
    ]);
  });
});
