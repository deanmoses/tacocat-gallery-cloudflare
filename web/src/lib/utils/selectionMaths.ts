/**
 * The arithmetic of selecting items in a grid by click, by a dragged rectangle and by a finger held and dragged. Items
 * are named by their index in the grid's order.
 */

export interface Point {
    x: number;
    y: number;
}

export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Every index from `from` to `to`, whichever is the greater */
export function indexRange(from: number, to: number): number[] {
    const low = Math.min(from, to);
    return Array.from({ length: Math.abs(from - to) + 1 }, (_, offset) => low + offset);
}

/** The rectangle with the two points at opposite corners */
export function rectBetween(one: Point, other: Point): Rect {
    return {
        x: Math.min(one.x, other.x),
        y: Math.min(one.y, other.y),
        width: Math.abs(one.x - other.x),
        height: Math.abs(one.y - other.y),
    };
}

/** Whether two rectangles overlap; touching edges do not count */
export function rectsOverlap(one: Rect, other: Rect): boolean {
    return (
        one.x < other.x + other.width &&
        one.x + one.width > other.x &&
        one.y < other.y + other.height &&
        one.y + one.height > other.y
    );
}

/** Which keys were held during a click or a drag */
export interface Modifiers {
    /** Shift: extend from the anchor */
    range: boolean;
    /** Command or Control: add to or take from what is selected */
    toggle: boolean;
}

export interface Selection {
    selected: Set<number>;
    /** Where a later shift-click extends from */
    anchor: number | undefined;
}

/**
 * The selection after a click on the item at `index`, or on the gaps between items when undefined, as a desktop file
 * manager has it: a plain click selects that item alone, a toggle click adds or removes it, a range click selects from
 * the anchor to it, and a plain click on a gap clears.
 */
export function clickSelection(current: Selection, index: number | undefined, { range, toggle }: Modifiers): Selection {
    const { selected, anchor } = current;
    if (index === undefined) {
        return range || toggle ? current : { selected: new Set(), anchor };
    }
    if (range && anchor !== undefined) {
        const run = new Set(indexRange(anchor, index));
        return { selected: toggle ? selected.union(run) : run, anchor };
    }
    const clicked = new Set([index]);
    return { selected: toggle ? selected.symmetricDifference(clicked) : clicked, anchor: index };
}

/** The selection while a rectangle is dragged over the items in `hits`: those alone, or added to `base` with a modifier held */
export function rectangleSelection(
    base: ReadonlySet<number>,
    hits: readonly number[],
    modifiers: Modifiers,
): Set<number> {
    const covered = new Set(hits);
    return modifiers.range || modifiers.toggle ? base.union(covered) : covered;
}

/**
 * The selection while a held finger is dragged from the item at `start` to the one at `current`: the run between them
 * joins `base` when `adding`, and leaves it otherwise. Dragging back over items gives them back what `base` had.
 */
export function paintSelection(
    base: ReadonlySet<number>,
    start: number,
    current: number,
    adding: boolean,
): Set<number> {
    const run = new Set(indexRange(start, current));
    return adding ? base.union(run) : base.difference(run);
}

/**
 * How many pixels to scroll this frame while a drag is held at `pointerY`, between a scroller's `top` and `bottom`: nothing
 * in the middle, and faster the further the pointer is into, or past, the band of `edge` pixels at either end.
 */
export function edgeScrollStep(pointerY: number, top: number, bottom: number, edge = 60): number {
    const above = top + edge - pointerY;
    if (above > 0) return -Math.ceil(above / 4);
    const below = pointerY - (bottom - edge);
    return below > 0 ? Math.ceil(below / 4) : 0;
}
