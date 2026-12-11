import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import YearAlbumPage from './YearAlbumPage.svelte';
import toAlbum from '#lib/models/impl/AlbumCreator.ts';
import { resetAlbumState, seedLoadedAlbum } from '#lib/test-support/albumState.ts';
import { albumRecord } from '#lib/test-support/records.ts';
import { goto } from '$app/navigation';
import { holdUntilContextMenu } from '#lib/test-support/press.ts';
import { signedIn } from '#lib/test-support/session.ts';

vi.mock(import('$app/navigation'), () => ({ goto: vi.fn<typeof goto>() }));

/**
 * A year's neighbours come from the root album's child list, read off the
 * store, so the page has to follow the root arriving after it has rendered.
 */
const ALBUM = toAlbum(albumRecord()); // 2001
const ROOT = albumRecord({
    path: '/',
    parentPath: '',
    itemName: '',
    children: ['2000', '2001', '2002'].map((year) =>
        albumRecord({ path: `/${year}/`, parentPath: '/', itemName: year }),
    ),
});

describe(YearAlbumPage, () => {
    beforeEach(() => {
        resetAlbumState();
        vi.mocked(goto).mockClear();
    });

    // Years are paged through newest first, so prev is the later year
    it('links prev to the later year and next to the earlier one', async () => {
        seedLoadedAlbum(ROOT);

        render(YearAlbumPage, { album: ALBUM });

        await expect.element(page.getByRole('link', { name: '2002', exact: true })).toHaveAttribute('href', '/2002');
        await expect.element(page.getByRole('link', { name: '2000', exact: true })).toHaveAttribute('href', '/2000');
    });

    it('disables the buttons until the root arrives, then links them', async () => {
        render(YearAlbumPage, { album: ALBUM });

        await expect
            .element(page.getByRole('link', { name: 'Next', exact: true }))
            .toHaveAttribute('aria-disabled', 'true');

        seedLoadedAlbum(ROOT);

        await expect.element(page.getByRole('link', { name: '2000', exact: true })).toHaveAttribute('href', '/2000');
    });

    describe('holding the title', () => {
        const title = page.getByRole('heading', { level: 1 });

        it('takes a guest to log in', async () => {
            await signedIn(null);
            render(YearAlbumPage, { album: ALBUM });

            holdUntilContextMenu(title.element());

            expect(goto).toHaveBeenCalledWith(expect.stringMatching(/^\/login\?returnPath=/v));
        });

        it('does nothing for an admin, who is logged in', async () => {
            await signedIn('moses');
            render(YearAlbumPage, { album: ALBUM });

            expect(holdUntilContextMenu(title.element())).toBe(false);
            expect(goto).not.toHaveBeenCalled();
        });
    });
});
