import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import RootAlbumPage from './RootAlbumPage.svelte';
import toAlbum from '#lib/models/impl/AlbumCreator.ts';
import { resetAlbumState } from '#lib/test-support/albumState.ts';
import { albumRecord } from '#lib/test-support/records.ts';
import { goto } from '$app/navigation';
import { holdUntilContextMenu } from '#lib/test-support/press.ts';
import { signedIn } from '#lib/test-support/session.ts';

vi.mock(import('$app/navigation'), () => ({ goto: vi.fn<typeof goto>() }));

const ROOT = toAlbum(albumRecord({ path: '/', parentPath: '', itemName: '' }));

describe(RootAlbumPage, () => {
    beforeEach(() => {
        resetAlbumState();
        vi.mocked(goto).mockClear();
    });

    describe('holding the title', () => {
        const title = page.getByRole('heading', { level: 1 });

        it('takes a guest to log in', async () => {
            await signedIn(null);
            render(RootAlbumPage, { album: ROOT });

            holdUntilContextMenu(title.element());

            expect(goto).toHaveBeenCalledWith(expect.stringMatching(/^\/login\?returnPath=/v));
        });

        it('does nothing for an admin, who is logged in', async () => {
            await signedIn('moses');
            render(RootAlbumPage, { album: ROOT });

            expect(holdUntilContextMenu(title.element())).toBe(false);
            expect(goto).not.toHaveBeenCalled();
        });
    });
});
