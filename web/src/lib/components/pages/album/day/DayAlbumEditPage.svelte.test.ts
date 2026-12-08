import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import DayAlbumEditPage from './DayAlbumEditPage.svelte';
import { resetAlbumState } from '#lib/test-support/albumState.ts';
import { dayAlbum, imageRecord, mediaPath, uploadEntry } from '#lib/test-support/records.ts';
import { albumState } from '#lib/stores/AlbumState.svelte.ts';
import { UploadState } from '#lib/models/album.ts';

describe(DayAlbumEditPage, () => {
    beforeEach(() => {
        resetAlbumState();
    });

    // An upload's tile is the height of the item it becomes, which has no summary
    it('shows each upload where the album will put it, with no status under it', async () => {
        const album = dayAlbum(['b', 'd'].map((name) => imageRecord({ path: mediaPath(name), itemName: name })));
        albumState.uploads = ['c', 'a'].map((name) =>
            uploadEntry({ path: mediaPath(name), status: UploadState.UPLOADING }),
        );

        render(DayAlbumEditPage, { album });

        await expect
            .poll(() =>
                page
                    .getByTestId('thumbnail')
                    .elements()
                    .map((thumbnail) => thumbnail.textContent.trim().replaceAll(/\s+/gv, ' ')),
            )
            .toStrictEqual(['a', 'B', 'c', 'D']);
    });
});
