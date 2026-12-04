import {
  checkCells,
  checkLayoutOnPaper,
  emptyLayoutSpec,
  prepareLayoutSpec,
  type StudioLayoutSpec,
} from '../src/domain/layout.js';
import {
  checkMat,
  DEFAULT_MAT,
  largestMatSide,
  matSelection,
  matStrokes,
  photoArea,
  photoCell,
  readCellMat,
  readMat,
  type StudioMat,
  turnMat,
  withMats,
} from '../src/domain/mat.js';
import { duplicateCell, resizeCells, rotateCells } from '../src/domain/place.js';
import { inches, mm } from '../src/domain/units.js';
import { matSummary, matTooWideMessage, matWidthLimit, matWidthsLinked } from '../src/react/view/mat-control.js';

const mat = (overrides: Partial<StudioMat> = {}): StudioMat => ({
  ...DEFAULT_MAT,
  top: mm(3),
  right: mm(3),
  bottom: mm(3),
  left: mm(3),
  ...overrides,
});
const cell = (overrides: Partial<{ x: number; y: number; width: number; height: number; mat: StudioMat }> = {}) => ({
  x: 0,
  y: 0,
  width: mm(50),
  height: mm(50),
  ...overrides,
});
const AREA = { width: mm(200), height: mm(200) };

describe('the photo area inside an inner border (#277)', () => {
  it('is the whole cell without one, and with one whose sides are all 0', () => {
    expect(photoArea(cell())).toEqual({ x: 0, y: 0, width: mm(50), height: mm(50) });
    expect(photoArea(cell({ mat: DEFAULT_MAT }))).toEqual({ x: 0, y: 0, width: mm(50), height: mm(50) });
  });

  it('takes each side off its own edge, in the cell’s coordinates', () => {
    const inside = photoArea(cell({ x: mm(10), y: mm(20), mat: mat({ bottom: mm(12) }) }));
    expect(inside).toEqual({ x: mm(13), y: mm(23), width: mm(44), height: mm(35) });
  });

  it('gives the photo a cell sized to that area, keeping the rest of the cell', () => {
    const framed = photoCell({ ...cell({ mat: mat() }), label: '2 × 2' });
    expect(framed).toMatchObject({ x: mm(3), y: mm(3), width: mm(44), height: mm(44), label: '2 × 2' });
  });
});

describe('how wide an inner border may be', () => {
  it('leaves the photo at least the smallest cell, across and down', () => {
    // 50 mm less 5 mm for the photo: 45 mm for left and right together.
    expect(checkMat(cell({ mat: mat({ left: mm(42), right: mm(3) }) }))).toBeNull();
    expect(checkMat(cell({ mat: mat({ left: mm(42), right: mm(3) + 1 }) }))).toBe('mat_too_wide');
    expect(checkMat(cell({ mat: mat({ top: mm(45), bottom: mm(1) }) }))).toBe('mat_too_wide');
  });

  it('says the widest one side may be with its opposite side as it is', () => {
    expect(largestMatSide(cell({ mat: mat({ right: mm(10) }) }), 'left')).toBe(mm(35));
    expect(largestMatSide(cell(), 'top')).toBe(mm(45));
  });

  it('⚠ refuses a cell made smaller than its border allows, rather than shrinking the border', () => {
    expect(checkCells([cell({ width: mm(10), mat: mat() })], AREA)).toBe('mat_too_wide');
    const cells = [cell({ mat: mat({ left: mm(20), right: mm(20) }) })];
    expect(resizeCells(AREA, cells, [0], { width: mm(30) })).toEqual({ refused: 'mat_too_wide' });
  });
});

describe('changing the inner border of several cells', () => {
  const cells = [cell(), cell({ x: mm(60), mat: mat({ color: '#000000' }) }), cell({ x: mm(120) })];

  it('changes only what the patch names, each cell keeping the rest of its own', () => {
    const result = withMats(cells, [0, 1], { top: mm(5) });
    if (!('cells' in result)) throw new Error('refused');
    expect(result.cells[0]?.mat).toEqual({ ...DEFAULT_MAT, top: mm(5) });
    expect(result.cells[1]?.mat).toEqual(mat({ color: '#000000', top: mm(5) }));
    expect(result.cells[2]).toBe(cells[2]);
  });

  it('⚠ changes none of them when one would be left too small for its photo', () => {
    const mixed = [cell(), cell({ x: mm(60), width: mm(10) })];
    expect(withMats(mixed, [0, 1], { left: mm(6) })).toEqual({ refused: 'mat_too_wide' });
  });

  it('takes the border off a cell when every side goes back to 0', () => {
    const result = withMats(cells, [1], { top: 0, right: 0, bottom: 0, left: 0 });
    if (!('cells' in result)) throw new Error('refused');
    expect(result.cells[1]).not.toHaveProperty('mat');
  });

  it('refuses a colour or a style that is not one', () => {
    expect(withMats(cells, [0], { color: 'red' })).toEqual({ refused: 'invalid_spec' });
    expect(withMats(cells, [0], { style: 'wavy' as StudioMat['style'] })).toEqual({ refused: 'invalid_spec' });
  });

  it('says what the selected cells share, and "mixed" where they differ', () => {
    expect(matSelection([cells[0] ?? {}, cells[2] ?? {}])).toEqual(DEFAULT_MAT);
    const selection = matSelection(cells);
    expect(selection.top).toBe('mixed');
    expect(selection.color).toBe('mixed');
    expect(selection.style).toBe('solid');
  });
});

describe('the inner border moves with its cell', () => {
  it('turns with a quarter turn: what was on the left is now on top', () => {
    expect(turnMat(mat({ left: mm(1), top: mm(2), right: mm(3), bottom: mm(4) }))).toMatchObject({
      top: mm(1),
      right: mm(2),
      bottom: mm(3),
      left: mm(4),
    });
    const turned = rotateCells(AREA, [cell({ width: mm(40), mat: mat({ bottom: mm(10) }) })], [0]);
    if (!('cells' in turned)) throw new Error('refused');
    expect(turned.cells[0]?.mat).toMatchObject({ left: mm(10), bottom: mm(3) });
  });

  it('is kept by a resize and carried by a copy, beside the cell or elsewhere', () => {
    const framed = cell({ mat: mat() });
    const resized = resizeCells(AREA, [framed], [0], { width: mm(60) });
    if (!('cells' in resized)) throw new Error('refused');
    expect(resized.cells[0]?.mat).toEqual(mat());
    expect(duplicateCell(AREA, [framed], 0).cells[1]?.mat).toEqual(mat());
    // No room beside it: the copy goes to the first free place, and still has its border.
    const full = { width: mm(50), height: mm(200) };
    expect(duplicateCell(full, [framed], 0).cells[1]?.mat).toEqual(mat());
  });

  it('⚠ stays in millimetres on another paper, and refuses one that leaves a photo no room', () => {
    const A4 = { key: 'a4', label: 'A4', width: mm(210), height: mm(297) };
    const TWO_R = { key: '2r', label: '2R', width: inches(2.5), height: inches(3.5) };
    const grid: StudioLayoutSpec = {
      ...emptyLayoutSpec(A4, 0),
      sizing: 'percent',
      cells: [{ x: 0, y: 0, width: mm(42), height: mm(42), mat: mat({ left: mm(10), right: mm(10) }) }],
    };
    expect(checkLayoutOnPaper(grid, A4)).toBeNull();
    // On a 2R the cell is about 12.7 mm wide: 20 mm of border cannot fit.
    expect(checkLayoutOnPaper(grid, TWO_R)).toBe('mat_too_wide');
  });
});

describe('an inner border saved and read back', () => {
  const base = { ...emptyLayoutSpec({ key: 'a4', label: 'A4', width: mm(210), height: mm(297) }, mm(5)) };

  it('keeps a cell’s border, and reads a layout saved before borders as it was', () => {
    const saved = prepareLayoutSpec({ ...base, cells: [cell({ mat: mat({ color: '#F5F0E1' }) })] });
    if (!('spec' in saved)) throw new Error('refused');
    expect(saved.spec.cells[0]?.mat).toEqual(mat({ color: '#f5f0e1' }));
    const old = prepareLayoutSpec({ ...base, cells: [cell()] });
    if (!('spec' in old)) throw new Error('refused');
    expect(old.spec.cells[0]).toEqual(cell());
  });

  it('stores a border with every side 0, or null, as none', () => {
    expect(readCellMat(DEFAULT_MAT)).toBeUndefined();
    expect(readCellMat(null)).toBeUndefined();
    const saved = prepareLayoutSpec({ ...base, cells: [{ ...cell(), mat: DEFAULT_MAT }] });
    expect('spec' in saved && saved.spec.cells[0]).toEqual(cell());
  });

  it('refuses a layout with a border that is not one, or too wide for its cell', () => {
    expect(prepareLayoutSpec({ ...base, cells: [{ ...cell(), mat: { ...mat(), top: -1 } }] })).toEqual({
      refused: 'invalid_spec',
    });
    expect(prepareLayoutSpec({ ...base, cells: [{ ...cell(), mat: { ...mat(), top: 1.5 } }] })).toEqual({
      refused: 'invalid_spec',
    });
    expect(prepareLayoutSpec({ ...base, cells: [cell({ mat: mat({ top: mm(46) }) })] })).toEqual({
      refused: 'mat_too_wide',
    });
    expect(readMat({ ...mat(), color: '#fff' })).toBeNull();
    expect(readMat({ ...mat(), style: 'groove' })).toBeNull();
  });
});

describe('drawing an inner border', () => {
  const outer = { x: 0, y: 0, width: 100, height: 80 };
  const inner = { x: 10, y: 5, width: 70, height: 60 };

  it('⚠ tiles the band with its four sides and never draws a corner twice', () => {
    const strokes = matStrokes(outer, inner, 'solid', 150);
    expect(strokes).toEqual([
      // Top and bottom across the whole width, corners included…
      { x1: 0, y1: 2.5, x2: 100, y2: 2.5, width: 5, dash: null },
      { x1: 0, y1: 72.5, x2: 100, y2: 72.5, width: 15, dash: null },
      // …and the sides only between them.
      { x1: 5, y1: 5, x2: 5, y2: 65, width: 10, dash: null },
      { x1: 90, y1: 5, x2: 90, y2: 65, width: 20, dash: null },
    ]);
  });

  it('skips a side with no width', () => {
    const strokes = matStrokes(outer, { ...inner, x: 0, width: 80 }, 'solid', 150);
    expect(strokes.map((stroke) => stroke.width)).toEqual([5, 15, 20]);
  });

  it('draws a double border as its outer and inner thirds, with paper between', () => {
    const strokes = matStrokes(
      { x: 0, y: 0, width: 90, height: 90 },
      { x: 30, y: 30, width: 30, height: 30 },
      'double',
      1,
    );
    expect(strokes).toHaveLength(8);
    expect(strokes.every((stroke) => stroke.width === 10)).toBe(true);
    expect(strokes[0]).toMatchObject({ y1: 5 });
    expect(strokes[4]).toMatchObject({ y1: 25, x1: 20, x2: 70 });
  });

  it('dashes a dashed side, never shorter than the floor, and dots a dotted one square', () => {
    const [top] = matStrokes(outer, inner, 'dashed', 150);
    expect(top?.dash).toEqual([150, 99]);
    const [dotted] = matStrokes(outer, inner, 'dotted', 150);
    expect(dotted?.dash).toEqual([5, 5]);
  });
});

describe('the inner border panel', () => {
  it('says the widest width that fits every selected cell', () => {
    const cells = [cell({ mat: mat() }), cell({ x: mm(60), width: mm(20) })];
    expect(matWidthLimit(cells, 'left')).toBe(mm(15));
    expect(matWidthLimit(cells, 'all')).toBe(mm(7.5));
    expect(matTooWideMessage(cells, 'left', 'mm')).toBe(
      'That leaves the photo too little room: the left can be at most 15 mm for every selected cell.',
    );
    expect(matTooWideMessage([cell()], 'all', 'mm')).toBe(
      'That leaves the photo too little room: each side can be at most 22.5 mm in this cell.',
    );
  });

  it('links the four widths when they are the same, and sums the border up', () => {
    expect(matWidthsLinked(matSelection([cell({ mat: mat() })]))).toBe(true);
    expect(matWidthsLinked(matSelection([cell({ mat: mat({ bottom: mm(10) }) })]))).toBe(false);
    expect(matSummary(matSelection([cell()]), 'mm')).toBe('None');
    expect(matSummary(matSelection([cell({ mat: mat() })]), 'mm')).toBe('3 mm, solid');
    expect(matSummary(matSelection([cell({ mat: mat({ bottom: mm(10), style: 'double' }) })]), 'mm')).toBe(
      '3 / 3 / 10 / 3 mm, double',
    );
    expect(matSummary(matSelection([cell(), cell({ mat: mat() })]), 'mm')).toBe('Mixed');
  });
});
