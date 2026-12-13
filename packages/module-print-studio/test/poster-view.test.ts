import { STUDIO_DEFAULT_KEYMAP } from '../src/domain/keymap.js';
import type { StudioLayoutSpec } from '../src/domain/layout.js';
import { defaultPosterSpec } from '../src/domain/poster.js';
import { inches, mm } from '../src/domain/units.js';
import { entryWorkName } from '../src/react/view/history.js';
import { type PosterKeyContext, posterKeyAction, posterShortcutBar } from '../src/react/view/keys.js';
import {
  POSTER_PREVIEW_MAX_PIXELS,
  posterBlurryWarning,
  posterDimensions,
  posterDivision,
  posterImageLine,
  posterLengthUnit,
  posterName,
  posterPreviewDpi,
  posterStartPage,
  posterSummary,
} from '../src/react/view/poster.js';

const A4: StudioLayoutSpec = {
  version: 1,
  paper: { key: 'a4', label: 'A4', width: mm(210), height: mm(297) },
  orientation: 'portrait',
  margins: { top: mm(12), right: mm(12), bottom: mm(3), left: mm(12) },
  cells: [{ x: 0, y: 0, width: mm(20), height: mm(20) }],
  guides: true,
};

describe('posterStartPage', () => {
  it('starts on the given paper with 5 mm on every side and no cells', () => {
    const page = posterStartPage(A4);
    expect(page.margins).toEqual({ top: mm(5), right: mm(5), bottom: mm(5), left: mm(5) });
    expect(page.cells).toEqual([]);
    expect(page.guides).toBe(false);
    expect(page.paper).toEqual(A4.paper);
  });
});

describe('the poster’s words', () => {
  const spec = { ...defaultPosterSpec(posterStartPage(A4)), rows: 2, columns: 3 };

  it('says the finished size, the sheets and the paper', () => {
    expect(posterSummary(spec, 'cm')).toBe('58 × 56.4 cm on 6 sheets of A4');
    expect(posterDivision(spec)).toBe('2 rows × 3 columns');
    expect(posterDivision({ rows: 1, columns: 1 })).toBe('1 row × 1 column');
    expect(posterName(spec)).toBe('Poster 2 × 3');
  });

  it('says lengths in inches when the rulers read inches, and centimetres otherwise', () => {
    expect(posterLengthUnit('in')).toBe('in');
    expect(posterLengthUnit('mm')).toBe('cm');
    expect(posterLengthUnit(null)).toBe('cm');
    expect(posterDimensions({ width: inches(24), height: inches(36.25) }, 'in')).toBe('24 × 36.3 in');
  });

  it('says how large and how sharp the photo prints', () => {
    expect(posterImageLine({ width: mm(840), height: mm(560) }, 119.6, 'cm')).toBe('84 × 56 cm · about 120 dpi');
  });

  it('warns under 150 dpi, and says the print can still go ahead', () => {
    expect(posterBlurryWarning(150)).toBeNull();
    expect(posterBlurryWarning(90)).toMatch(/about 90 dots per inch/);
    expect(posterBlurryWarning(90)).toMatch(/can still be printed/);
  });
});

describe('posterPreviewDpi', () => {
  it('never draws the poster past the canvas cap on its long side', () => {
    // A poster two metres wide, looked at six times closer.
    const poster = { width: mm(2000), height: mm(1400) };
    const dpi = posterPreviewDpi(poster, 6000);
    expect((poster.width / inches(1)) * dpi).toBeLessThanOrEqual(POSTER_PREVIEW_MAX_PIXELS + 0.001);
  });

  it('is the ordinary preview resolution for a small poster', () => {
    const poster = { width: mm(400), height: mm(287) };
    expect(posterPreviewDpi(poster, 1000)).toBeCloseTo(1000 / (400 / 25.4));
  });
});

describe('poster keys', () => {
  const keys = STUDIO_DEFAULT_KEYMAP;
  const context: PosterKeyContext = { photo: true, selected: 0, sheets: 4, canUndo: true, canRedo: false };

  it('zooms, turns, resets and moves the photo with the Print screen’s keys', () => {
    expect(posterKeyAction(keys.zoomIn, context, keys)).toEqual({ kind: 'zoom', by: 0.1 });
    expect(posterKeyAction(keys.turnPhoto, context, keys)).toEqual({ kind: 'turn', toward: 'right' });
    expect(posterKeyAction(keys.resetPhoto, context, keys)).toEqual({ kind: 'reset' });
    expect(posterKeyAction('ArrowLeft', context, keys)).toEqual({ kind: 'move', dx: -0.02, dy: 0 });
  });

  it('does nothing to a photo that is not there', () => {
    const empty = { ...context, photo: false };
    expect(posterKeyAction(keys.zoomIn, empty, keys)).toBeNull();
    expect(posterKeyAction('ArrowLeft', empty, keys)).toBeNull();
    expect(posterKeyAction(keys.download, empty, keys)).toBeNull();
  });

  it('has no meaning for emptying, arranging or paging', () => {
    expect(posterKeyAction(keys.emptyCells, context, keys)).toBeNull();
    expect(posterKeyAction(keys.arrangeEach, context, keys)).toBeNull();
    expect(posterKeyAction(keys.nextPage, context, keys)).toBeNull();
  });

  it('selects every sheet, and Esc lets go only when some are selected', () => {
    expect(posterKeyAction(keys.selectAll, context, keys)).toEqual({ kind: 'select', what: 'all' });
    expect(posterKeyAction('Escape', context, keys)).toBeNull();
    expect(posterKeyAction('Escape', { ...context, selected: 2 }, keys)).toEqual({ kind: 'select', what: 'none' });
  });

  it('shows on the bar only what acts now, with the sheets named as sheets', () => {
    const labels = posterShortcutBar(context, keys).map((entry) => entry.label);
    expect(labels).toContain('Select every sheet');
    expect(labels).toContain('Move photo');
    expect(labels).not.toContain('Empty');
    expect(labels).not.toContain('Redo');
    expect(labels).not.toContain('Deselect');
  });
});

describe('entryWorkName', () => {
  it('names an entry by its own name, else by its kind', () => {
    expect(entryWorkName({ layoutName: 'Poster 2 × 3', kind: 'poster' })).toBe('Poster 2 × 3');
    expect(entryWorkName({ layoutName: null, kind: 'poster' })).toBe('A poster');
    expect(entryWorkName({ layoutName: null, kind: 'pages' })).toBe('A document');
    expect(entryWorkName({ layoutName: null, kind: 'something new' })).toBe('A layout');
  });
});
