import type { StudioLayoutSpec } from '../src/domain/layout.js';
import {
  checkPosterSpec,
  clipTarget,
  defaultPosterSpec,
  overlapBands,
  posterFitZoom,
  posterFrame,
  posterImageSize,
  posterLabelPlace,
  posterRefusalMessage,
  posterSize,
  posterTileSize,
  posterTiles,
  posterTilesToPrint,
  STUDIO_POSTER_LABEL_BAND_MIN,
  STUDIO_POSTER_OVERLAP_DEFAULT,
  STUDIO_POSTER_SHEETS_MAX,
  type StudioPosterSpec,
} from '../src/domain/poster.js';
import { mm } from '../src/domain/units.js';

/** An A4, portrait, 5 mm on every side: a 200 × 287 mm piece. */
const A4: StudioLayoutSpec = {
  version: 1,
  paper: { key: 'a4', label: 'A4', width: mm(210), height: mm(297) },
  orientation: 'portrait',
  margins: { top: mm(5), right: mm(5), bottom: mm(5), left: mm(5) },
  cells: [],
  guides: false,
};

function poster(patch: Partial<StudioPosterSpec> = {}): StudioPosterSpec {
  return { ...defaultPosterSpec(A4), ...patch };
}

describe('defaultPosterSpec', () => {
  it('starts 2 × 2 with a 10 mm overlap and the marks on, and takes no cells from the page', () => {
    const spec = defaultPosterSpec({ ...A4, cells: [{ x: 0, y: 0, width: mm(10), height: mm(10) }], guides: true });
    expect(spec).toMatchObject({ rows: 2, columns: 2, overlap: mm(10), marks: true });
    expect(spec.page.cells).toEqual([]);
    expect(spec.page.guides).toBe(false);
    expect(STUDIO_POSTER_OVERLAP_DEFAULT).toBe(mm(10));
  });
});

describe('posterSize', () => {
  it('is every piece less one overlap at each seam', () => {
    expect(posterTileSize(poster())).toEqual({ width: mm(200), height: mm(287) });
    // 3 × 200 − 2 × 10 across; 2 × 287 − 1 × 10 down.
    expect(posterSize(poster({ rows: 2, columns: 3 }))).toEqual({ width: mm(580), height: mm(564) });
  });

  it('is the pieces butted together with no overlap, and one piece for 1 × 1', () => {
    expect(posterSize(poster({ rows: 1, columns: 2, overlap: 0 }))).toEqual({ width: mm(400), height: mm(287) });
    expect(posterSize(poster({ rows: 1, columns: 1 }))).toEqual({ width: mm(200), height: mm(287) });
  });

  it('follows the paper turned landscape', () => {
    expect(posterTileSize(poster({ page: { ...A4, orientation: 'landscape' } }))).toEqual({
      width: mm(287),
      height: mm(200),
    });
  });
});

describe('posterTiles', () => {
  it('names the sheets as a map does and lists them left to right, then down', () => {
    const tiles = posterTiles(poster({ rows: 2, columns: 3 }));
    expect(tiles.map((tile) => tile.label)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
    expect(tiles.map((tile) => tile.index)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('starts each window one piece less one overlap after the last, so neighbours share a strip', () => {
    const tiles = posterTiles(poster({ rows: 2, columns: 2 }));
    expect(tiles[0]?.window).toEqual({ x: 0, y: 0, width: mm(200), height: mm(287) });
    expect(tiles[1]?.window).toEqual({ x: mm(190), y: 0, width: mm(200), height: mm(287) });
    expect(tiles[3]?.window).toEqual({ x: mm(190), y: mm(277), width: mm(200), height: mm(287) });
  });

  it('ends the last window exactly at the poster’s edge', () => {
    const spec = poster({ rows: 3, columns: 4, overlap: mm(7) });
    const last = posterTiles(spec).at(-1);
    const size = posterSize(spec);
    expect(last ? last.window.x + last.window.width : 0).toBe(size.width);
    expect(last ? last.window.y + last.window.height : 0).toBe(size.height);
  });
});

describe('checkPosterSpec', () => {
  it('accepts the default', () => {
    expect(checkPosterSpec(poster())).toBeNull();
  });

  it('refuses rows or columns that are not whole numbers from 1 to 10', () => {
    expect(checkPosterSpec(poster({ rows: 0 }))).toBe('invalid_division');
    expect(checkPosterSpec(poster({ columns: 11 }))).toBe('invalid_division');
    expect(checkPosterSpec(poster({ rows: 1.5 }))).toBe('invalid_division');
  });

  it('refuses more sheets than a result may have', () => {
    expect(STUDIO_POSTER_SHEETS_MAX).toBe(50);
    expect(checkPosterSpec(poster({ rows: 5, columns: 10 }))).toBeNull();
    expect(checkPosterSpec(poster({ rows: 6, columns: 9 }))).toBe('too_many_sheets');
  });

  it('refuses an overlap past 50 mm, a negative one, or one of half a piece', () => {
    expect(checkPosterSpec(poster({ overlap: -1 }))).toBe('overlap_too_wide');
    expect(checkPosterSpec(poster({ overlap: mm(51) }))).toBe('overlap_too_wide');
    // A 2R's 3 mm margins leave a 57.5 mm wide piece: half of it is under 50 mm.
    const small = { ...A4, paper: { key: '2r', label: '2R', width: mm(63.5), height: mm(88.9) } };
    const smallMargins = { ...small, margins: { top: mm(3), right: mm(3), bottom: mm(3), left: mm(3) } };
    expect(checkPosterSpec(poster({ page: smallMargins, overlap: mm(28.75) }))).toBe('overlap_too_wide');
    expect(checkPosterSpec(poster({ page: smallMargins, overlap: mm(28) }))).toBeNull();
  });

  it('refuses margins that leave nothing to print', () => {
    const page = { ...A4, margins: { top: mm(150), right: mm(5), bottom: mm(150), left: mm(5) } };
    expect(checkPosterSpec(poster({ page }))).toBe('no_printable_area');
  });

  it('says every refusal as a sentence', () => {
    for (const refusal of ['no_printable_area', 'invalid_division', 'too_many_sheets', 'overlap_too_wide'] as const) {
      expect(posterRefusalMessage(refusal)).toMatch(/\.$/);
    }
  });
});

describe('overlapBands', () => {
  const spec = poster({ rows: 2, columns: 2 });

  it('gives a sheet the right and bottom strips its neighbours cover', () => {
    expect(overlapBands(spec, { row: 0, column: 0 })).toEqual({
      right: { x: mm(190), y: 0, width: mm(10), height: mm(287) },
      bottom: { x: 0, y: mm(277), width: mm(200), height: mm(10) },
    });
  });

  it('gives the last column no right strip, the last row no bottom one, and the last sheet neither', () => {
    expect(overlapBands(spec, { row: 0, column: 1 }).right).toBeNull();
    expect(overlapBands(spec, { row: 1, column: 0 }).bottom).toBeNull();
    expect(overlapBands(spec, { row: 1, column: 1 })).toEqual({ right: null, bottom: null });
  });

  it('gives none with no overlap', () => {
    expect(overlapBands(poster({ overlap: 0 }), { row: 0, column: 0 })).toEqual({ right: null, bottom: null });
  });
});

describe('posterLabelPlace', () => {
  const spec = poster({ rows: 2, columns: 2 });

  it('prefers the bottom strip, then the right one, then the corner', () => {
    expect(posterLabelPlace(spec, { row: 0, column: 1 }).kind).toBe('bottom');
    expect(posterLabelPlace(spec, { row: 1, column: 0 }).kind).toBe('right');
    expect(posterLabelPlace(spec, { row: 1, column: 1 }).kind).toBe('corner');
  });

  it('puts a label in the middle of its strip, across it', () => {
    const place = posterLabelPlace(spec, { row: 0, column: 0 });
    expect(place.centre.y).toBe(mm(282));
    expect(place.room).toBe(mm(10));
  });

  it('goes to the corner when the strips are too narrow to hold it', () => {
    const narrow = poster({ overlap: STUDIO_POSTER_LABEL_BAND_MIN - 1 });
    expect(posterLabelPlace(narrow, { row: 0, column: 0 }).kind).toBe('corner');
  });
});

describe('posterTilesToPrint', () => {
  const tiles = posterTiles(poster({ rows: 2, columns: 2 }));

  it('sends every sheet unless only the selected ones are asked for', () => {
    expect(posterTilesToPrint(tiles, new Set([1]), false)).toHaveLength(4);
    expect(posterTilesToPrint(tiles, new Set([1, 3]), true).map((tile) => tile.label)).toEqual(['A2', 'B2']);
  });

  it('sends every sheet when "only the selected" is asked with none selected', () => {
    expect(posterTilesToPrint(tiles, new Set(), true)).toHaveLength(4);
  });
});

describe('the photo on the poster', () => {
  /** A landscape photo on a square poster. */
  const photo = { width: 4000, height: 2000 };
  const square = { width: mm(500), height: mm(500) };

  it('is always placed freely', () => {
    expect(posterFrame().free).toBe(true);
    expect(posterFrame({ zoom: 0.5 }).zoom).toBe(0.5);
  });

  it('covers the poster at zoom 1 and fits it at the fit zoom', () => {
    expect(posterImageSize(photo, square, posterFrame())).toEqual({ width: mm(1000), height: mm(500) });
    const fit = posterFitZoom(photo, square, posterFrame());
    expect(fit).toBeCloseTo(0.5);
    const fitted = posterImageSize(photo, square, posterFrame({ zoom: fit }));
    expect(fitted.width).toBeCloseTo(mm(500));
    expect(fitted.height).toBeCloseTo(mm(250));
  });

  it('fits a photo turned a quarter by its turned shape', () => {
    const tall = { width: mm(400), height: mm(800) };
    // Turned, the landscape photo is tall: it fits a tall poster whole.
    expect(posterFitZoom(photo, tall, { rotation: 90 })).toBeCloseTo(1);
    expect(posterFitZoom(photo, tall, { rotation: 0 })).toBeCloseTo(0.25);
  });
});

describe('clipTarget', () => {
  const target = { x: -1000, y: -500, width: 5000, height: 4000 };

  it('cuts a photo far larger than the sheet to the sheet and its pad', () => {
    expect(clipTarget(target, { x: 50, y: 60, width: 2000, height: 3000 }, 30)).toEqual({
      x: 20,
      y: 30,
      width: 2060,
      height: 3060,
    });
  });

  it('never grows past the photo itself', () => {
    expect(
      clipTarget({ x: 100, y: 100, width: 50, height: 50 }, { x: 0, y: 0, width: 1000, height: 1000 }, 30),
    ).toEqual({ x: 100, y: 100, width: 50, height: 50 });
  });

  it('is null when the photo misses the sheet', () => {
    expect(
      clipTarget({ x: 5000, y: 0, width: 10, height: 10 }, { x: 0, y: 0, width: 100, height: 100 }, 30),
    ).toBeNull();
  });
});
