import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { toast } from '@zerodevx/svelte-toast';
import type * as appState from '$app/state';
import { render } from '#lib/test-support/render.svelte.ts';
import { resetAlbumState, seedLoadedAlbum } from '#lib/test-support/albumState.ts';
import { albumRecord } from '#lib/test-support/records.ts';
import { fakeServer, jsonResponse, serverError } from '#lib/test-support/http.ts';
import ShareLinkButton from './ShareLinkButton.svelte';

const shown = vi.hoisted((): { url: URL } => ({ url: new URL('https://pix.example/') }));
vi.mock(import('$app/state'), () => ({ page: shown as Partial<typeof appState.page> as typeof appState.page }));

const ALBUM_PATH = '/2001/12-31/';
// The test's own page is on localhost, whose share host is album.localhost on the same port.
const LINK = `http://album.localhost:${location.port}/0123abcd`;

/** A clipboard that takes what it is handed once the text it was promised is known, as a browser's does. */
async function takeOnceKnown([item]: ClipboardItems): Promise<void> {
    await item?.getType('text/plain');
}

/** The text of what the clipboard was handed, read as the browser reads it once the promise it was given settles. */
async function written(write: { mock: { calls: [ClipboardItems][] } }): Promise<string[]> {
    const items = write.mock.calls.flatMap(([clipboardItems]) => clipboardItems);
    return Promise.all(items.map(async (item) => (await item.getType('text/plain')).text()));
}

describe(ShareLinkButton, () => {
    beforeEach(() => {
        shown.url = new URL('https://pix.example/2001/12-31');
        resetAlbumState();
        seedLoadedAlbum(albumRecord({ path: ALBUM_PATH, published: true }));
    });

    it.each([
        {
            what: 'is not published',
            seed: (): unknown => seedLoadedAlbum(albumRecord({ path: ALBUM_PATH, published: false })),
        },
        { what: 'has not loaded', seed: (): void => undefined },
    ])('is not offered for an album that $what', ({ seed }) => {
        resetAlbumState();
        seed();

        render(ShareLinkButton, {});

        expect(page.getByRole('button').elements()).toHaveLength(0);
    });

    it.each(['/', '/2001', '/2001/12-31/a.jpg'])('is not offered at %s, which is not a day album', (path) => {
        shown.url = new URL(path, 'https://pix.example');

        render(ShareLinkButton, {});

        expect(page.getByRole('button').elements()).toHaveLength(0);
    });

    it('hands the clipboard the link before the server has answered, since Safari takes it only within the click', async () => {
        const answer = Promise.withResolvers<Response>();
        fakeServer().post(`/api/share${ALBUM_PATH}`, async () => answer.promise);
        const write = vi.spyOn(navigator.clipboard, 'write').mockImplementation(takeOnceKnown);
        const push = vi.spyOn(toast, 'push');
        render(ShareLinkButton, {});

        await page.getByRole('button', { name: 'Link', exact: true }).click();

        expect(write.mock.calls).toHaveLength(1);
        expect(push).not.toHaveBeenCalled();

        answer.resolve(jsonResponse({ shareId: '0123abcd' }));

        await expect(written(write)).resolves.toStrictEqual([LINK]);

        await vi.waitFor(() => {
            expect(push.mock.calls).toStrictEqual([['Share link copied']]);
        });
    });

    it('shows the link to copy by hand when the browser refuses the clipboard', async () => {
        fakeServer().post(`/api/share${ALBUM_PATH}`, jsonResponse({ shareId: '0123abcd' }));
        vi.spyOn(navigator.clipboard, 'write').mockRejectedValue(new DOMException('Refused', 'NotAllowedError'));
        const push = vi.spyOn(toast, 'push');
        render(ShareLinkButton, {});

        await page.getByRole('button', { name: 'Link', exact: true }).click();

        await vi.waitFor(() => {
            expect(push.mock.calls).toStrictEqual([[`Copy the share link: ${LINK}`, { initial: 0 }]]);
        });
    });

    it('says why when the server makes no link', async () => {
        fakeServer().post(`/api/share${ALBUM_PATH}`, serverError('Server Error'));
        vi.spyOn(navigator.clipboard, 'write').mockImplementation(takeOnceKnown);
        const push = vi.spyOn(toast, 'push');
        render(ShareLinkButton, {});

        await page.getByRole('button', { name: 'Link', exact: true }).click();

        await vi.waitFor(() => {
            expect(push.mock.calls).toStrictEqual([['Error making share link: Server Error']]);
        });
    });
});
