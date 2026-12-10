import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
// The root layout imports the reset, whose line height sets how tall the header and nav are above the image
import '#lib/styles/reset.css';
import { render } from '#lib/test-support/render.svelte.ts';
import MediaPage from './MediaPage.svelte';
import { resetAlbumState } from '#lib/test-support/albumState.ts';
import { dayAlbum, imageRecord } from '#lib/test-support/records.ts';

/**
 * Beside the caption, the whole image fits in the window: a laptop's window is
 * shorter than a 1024-wide photo and the page around it. Below the breakpoint
 * the caption sits above the image and the image keeps the column's width.
 */
const LANDSCAPE = { width: 4032, height: 3024 };
const PORTRAIT = { width: 3024, height: 4032 };
const DESKTOP = { width: 1280, height: 800 };
/** A 13-inch MacBook Air's browser window: 1470 wide, with the menu bar and the browser's toolbars taking the rest */
const LAPTOP = { width: 1470, height: 830 };
/** The white below the image, inside the page's border */
const BELOW_IMAGE = 17;

function show(dimensions: { width: number; height: number }): DOMRect {
    const album = dayAlbum([imageRecord({ dimensions })]);
    const [media] = album.media;
    if (!media) throw new Error('The album holds no image');
    render(MediaPage, { album, media });
    return page.getByRole('region', { name: 'Media' }).getByRole('img').element().getBoundingClientRect();
}

describe(MediaPage, () => {
    beforeEach(() => {
        resetAlbumState();
    });

    afterEach(async () => {
        await page.viewport(DESKTOP.width, DESKTOP.height);
    });

    it.each([
        ['landscape', LANDSCAPE],
        ['portrait', PORTRAIT],
    ])('fits a %s image in a short window, and shrinks it no further', async (_shape, dimensions) => {
        await page.viewport(LAPTOP.width, LAPTOP.height);

        const image = show(dimensions);

        expect(image.bottom).toBeCloseTo(window.innerHeight - BELOW_IMAGE, -1);
        expect(image.bottom).toBeLessThanOrEqual(window.innerHeight);
        expect(image.width / image.height).toBeCloseTo(dimensions.width / dimensions.height, 1);
    });

    it('shows a landscape image at its own width in a window tall enough for it', async () => {
        await page.viewport(1600, 1200);

        const image = show(LANDSCAPE);

        expect(image.width).toBe(1024);
        expect(image.bottom).toBeLessThanOrEqual(window.innerHeight);
    });

    it('keeps the column width below the breakpoint, past the bottom of the window', async () => {
        // A tablet held upright, where the caption sits above the image
        await page.viewport(900, 600);

        const image = show(LANDSCAPE);
        const column = page.getByRole('region', { name: 'Media' }).element().getBoundingClientRect();

        expect(image.width).toBe(column.width);
        expect(image.bottom).toBeGreaterThan(window.innerHeight);
    });
});
