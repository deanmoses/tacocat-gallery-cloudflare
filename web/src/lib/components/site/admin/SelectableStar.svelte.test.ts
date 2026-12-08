import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import SelectableStar from './SelectableStar.svelte';

const PATH = '/2001/12-31/a.jpg';

/** The one star drawn, with whether its middle is inked: a solid star's is, an outline's is not. */
function star(): { solid: boolean; width: number } {
    const path = document.querySelector('path');
    if (path === null) throw new Error('No star is drawn');
    const { x, y, width, height } = path.getBBox();
    const middle = new DOMPoint(x + width / 2, y + height / 2);
    return { solid: path.isPointInFill(middle), width: path.getBoundingClientRect().width };
}

describe(SelectableStar, () => {
    it('draws a small outline on a photo that is not the album thumbnail, and a large solid star on the one that is', () => {
        const { rerender } = render(SelectableStar, { path: PATH, albumThumbPath: '/2001/12-31/b.jpg' });
        const unselected = star();

        rerender({ albumThumbPath: PATH });
        const selected = star();

        expect(unselected.solid).toBe(false);
        expect(selected.solid).toBe(true);
        expect(selected.width).toBeCloseTo(unselected.width * 2, 0);
    });

    it('keeps the outline while it grows, waiting for the choice to be saved', async () => {
        render(SelectableStar, { path: PATH, albumThumbPath: undefined });

        await page.getByRole('button', { name: 'Set as album thumbnail' }).click();

        expect(star().solid).toBe(false);
    });
});
