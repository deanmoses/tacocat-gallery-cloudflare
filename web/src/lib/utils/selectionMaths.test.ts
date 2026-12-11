import { describe, expect, it } from 'vitest';
import {
    clickSelection,
    edgeScrollStep,
    indexRange,
    paintSelection,
    rectBetween,
    rectangleSelection,
    rectsOverlap,
} from './selectionMaths.ts';

function byNumber(first: number, second: number): number {
    return first - second;
}

const PLAIN = { range: false, toggle: false };
const TOGGLE = { range: false, toggle: true };
const RANGE = { range: true, toggle: false };
const RANGE_TOGGLE = { range: true, toggle: true };

describe(indexRange, () => {
    it.each([
        { name: 'forwards', from: 2, to: 5, range: [2, 3, 4, 5] },
        { name: 'backwards', from: 5, to: 2, range: [2, 3, 4, 5] },
        { name: 'from an index to itself', from: 3, to: 3, range: [3] },
    ])('lists every index $name', ({ from, to, range }) => {
        expect(indexRange(from, to)).toStrictEqual(range);
    });
});

describe(rectBetween, () => {
    it('spans two points whichever corner the drag started from', () => {
        const expected = { x: 10, y: 20, width: 30, height: 40 };

        expect(rectBetween({ x: 10, y: 20 }, { x: 40, y: 60 })).toStrictEqual(expected);
        expect(rectBetween({ x: 40, y: 20 }, { x: 10, y: 60 })).toStrictEqual(expected);
    });
});

describe(rectsOverlap, () => {
    const item = { x: 100, y: 100, width: 50, height: 50 };

    it.each([
        { name: 'one that covers a corner of it', rect: { x: 140, y: 140, width: 50, height: 50 }, overlaps: true },
        { name: 'one inside it', rect: { x: 110, y: 110, width: 5, height: 5 }, overlaps: true },
        { name: 'one beside it', rect: { x: 160, y: 100, width: 50, height: 50 }, overlaps: false },
        { name: 'one below it', rect: { x: 100, y: 160, width: 50, height: 50 }, overlaps: false },
        { name: 'one that only touches its edge', rect: { x: 150, y: 100, width: 50, height: 50 }, overlaps: false },
    ])('says $overlaps for $name', ({ rect, overlaps }) => {
        expect(rectsOverlap(rect, item)).toBe(overlaps);
    });
});

describe(clickSelection, () => {
    const current = { selected: new Set([1, 2]), anchor: 2 };

    it.each([
        { name: 'a plain click selects that item alone', index: 5, keys: PLAIN, selected: [5], anchor: 5 },
        { name: 'a toggle click adds an item', index: 5, keys: TOGGLE, selected: [1, 2, 5], anchor: 5 },
        { name: 'a toggle click removes a selected item', index: 1, keys: TOGGLE, selected: [2], anchor: 1 },
        { name: 'a range click selects from the anchor', index: 4, keys: RANGE, selected: [2, 3, 4], anchor: 2 },
        { name: 'a range click back selects up to the anchor', index: 0, keys: RANGE, selected: [0, 1, 2], anchor: 2 },
        {
            name: 'a range click with toggle adds the run',
            index: 4,
            keys: RANGE_TOGGLE,
            selected: [1, 2, 3, 4],
            anchor: 2,
        },
        { name: 'a plain click on a gap clears', index: undefined, keys: PLAIN, selected: [], anchor: 2 },
        {
            name: 'a toggle click on a gap changes nothing',
            index: undefined,
            keys: TOGGLE,
            selected: [1, 2],
            anchor: 2,
        },
        { name: 'a range click on a gap changes nothing', index: undefined, keys: RANGE, selected: [1, 2], anchor: 2 },
    ])('$name', ({ index, keys, selected, anchor }) => {
        const next = clickSelection(current, index, keys);

        expect([...next.selected].toSorted(byNumber)).toStrictEqual(selected);
        expect(next.anchor).toBe(anchor);
    });

    it('a range click with no anchor yet selects that item alone, and anchors there', () => {
        const next = clickSelection({ selected: new Set(), anchor: undefined }, 3, RANGE);

        expect([...next.selected]).toStrictEqual([3]);
        expect(next.anchor).toBe(3);
    });
});

describe(rectangleSelection, () => {
    const base = new Set([0, 1]);

    it.each([
        { name: 'only what the rectangle covers', keys: PLAIN, selected: [4, 5] },
        { name: 'what was selected too, with toggle held', keys: TOGGLE, selected: [0, 1, 4, 5] },
        { name: 'what was selected too, with range held', keys: RANGE, selected: [0, 1, 4, 5] },
    ])('selects $name', ({ keys, selected }) => {
        expect([...rectangleSelection(base, [4, 5], keys)].toSorted(byNumber)).toStrictEqual(selected);
    });
});

describe(paintSelection, () => {
    const base = new Set([0, 5]);

    it('adds the run from where the finger went down to where it is', () => {
        expect([...paintSelection(base, 2, 4, true)].toSorted(byNumber)).toStrictEqual([0, 2, 3, 4, 5]);
    });

    it('removes the run when the finger went down on a selected item', () => {
        expect([...paintSelection(new Set([0, 1, 2, 5]), 0, 1, false)].toSorted(byNumber)).toStrictEqual([2, 5]);
    });

    it('gives back what the selection had when the finger is dragged back', () => {
        const further = paintSelection(base, 2, 6, true);
        const back = paintSelection(base, 2, 3, true);

        expect([...further].toSorted(byNumber)).toStrictEqual([0, 2, 3, 4, 5, 6]);
        expect([...back].toSorted(byNumber)).toStrictEqual([0, 2, 3, 5]);
    });
});

describe(edgeScrollStep, () => {
    it.each([
        { name: 'nothing in the middle', pointerY: 300, step: 0 },
        { name: 'up, slowly, just inside the top band', pointerY: 156, step: -1 },
        { name: 'up, faster, at the top edge', pointerY: 100, step: -15 },
        { name: 'up, faster still, past the top edge', pointerY: 60, step: -25 },
        { name: 'down, slowly, just inside the bottom band', pointerY: 444, step: 1 },
        { name: 'down, faster, past the bottom edge', pointerY: 540, step: 25 },
    ])('scrolls $name', ({ pointerY, step }) => {
        expect(edgeScrollStep(pointerY, 100, 500)).toBe(step);
    });
});
