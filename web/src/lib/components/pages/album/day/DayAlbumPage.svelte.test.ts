import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import DayAlbumPage from './DayAlbumPage.svelte';
import { resetAlbumState, seedLoadedAlbum } from '#lib/test-support/albumState.ts';
import { albumRecord, dayAlbum, imageRecord, mediaPath, uploadEntry } from '#lib/test-support/records.ts';
import { shortDate } from '#lib/utils/date-utils.ts';
import { albumState } from '#lib/stores/AlbumState.svelte.ts';
import { UploadState } from '#lib/models/album.ts';

/**
 * The prev and next buttons come from the parent album's child list, read off
 * the store. On a cold visit the album and its parent load in parallel and
 * either can land first, so the page has to follow the parent arriving after
 * it has rendered.
 */
const ALBUM = dayAlbum([]); // the newest of its year
const PARENT = albumRecord({
    children: [
        albumRecord({ path: '/2001/12-30/', parentPath: '/2001/', itemName: '12-30' }),
        albumRecord({ path: ALBUM.path, parentPath: '/2001/', itemName: '12-31' }),
    ],
});
// The browser's locale decides the text; which album it names is the assertion
const OLDER = shortDate(new Date(2001, 11, 30));

describe(DayAlbumPage, () => {
    beforeEach(() => {
        resetAlbumState();
    });

    it('links next to the older sibling, and has nothing newer to link prev to', async () => {
        seedLoadedAlbum(PARENT);

        render(DayAlbumPage, { album: ALBUM });

        await expect
            .element(page.getByRole('link', { name: OLDER, exact: true }))
            .toHaveAttribute('href', '/2001/12-30');
        await expect
            .element(page.getByRole('link', { name: 'Previous', exact: true }))
            .toHaveAttribute('aria-disabled', 'true');
    });

    it('disables the buttons until the parent arrives, then links them', async () => {
        render(DayAlbumPage, { album: ALBUM });

        await expect
            .element(page.getByRole('link', { name: 'Next', exact: true }))
            .toHaveAttribute('aria-disabled', 'true');

        seedLoadedAlbum(PARENT);

        await expect
            .element(page.getByRole('link', { name: OLDER, exact: true }))
            .toHaveAttribute('href', '/2001/12-30');
    });

    // An upload's tile is the height of the item it becomes, which has no summary
    it('shows each upload where the album will put it, with no status under it', async () => {
        const album = dayAlbum(['b', 'd'].map((name) => imageRecord({ path: mediaPath(name), itemName: name })));
        albumState.uploads = ['c', 'a'].map((name) =>
            uploadEntry({ path: mediaPath(name), status: UploadState.UPLOADING }),
        );

        render(DayAlbumPage, { album });

        await expect
            .poll(() =>
                page
                    .getByTestId('thumbnail')
                    .elements()
                    .map((thumbnail) => thumbnail.textContent.trim().replaceAll(/\s+/gv, ' ')),
            )
            .toStrictEqual(['a', 'B', 'c', 'D']);
    });

    it("holds an upload's slot while its thumbnail's code loads", () => {
        albumState.uploads = [uploadEntry({ path: mediaPath('a'), status: UploadState.UPLOADING })];

        render(DayAlbumPage, { album: dayAlbum([]) });

        expect(page.getByTestId('thumbnail').elements()).toHaveLength(1);
    });
});
