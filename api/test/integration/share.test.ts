import { isShareId, parseShareLink, parseSharedAlbum } from '@tacocat-gallery/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { call, parseExactly, putDay, putItem, storedItem, write } from '../helpers';

async function shareIdOf(albumPath: string): Promise<string> {
    const link = await parseExactly(await write('POST', `/api/share${albumPath}`), parseShareLink);
    return link.shareId;
}

describe('sharing an album', () => {
    beforeEach(async () => {
        await putDay('/2001/06-15/', { published: true });
        await putDay('/2001/06-16/');
    });

    it('gives a day album an ID with no look-alike characters, and keeps it in the album', async () => {
        const shareId = await shareIdOf('/2001/06-15/');
        const row = await storedItem('/2001/', '06-15');

        expect(shareId).toSatisfy(isShareId);
        expect(row?.shareId).toBe(shareId);
    });

    it('answers the same ID every time, and another for another album', async () => {
        const first = await shareIdOf('/2001/06-15/');
        const again = await shareIdOf('/2001/06-15/');
        const other = await shareIdOf('/2001/06-16/');

        expect(again).toBe(first);
        expect(other).not.toBe(first);
    });

    it('keeps the ID when the album is saved again whole', async () => {
        const shareId = await shareIdOf('/2001/06-15/');

        await putItem({ parentPath: '/2001/', itemName: '06-15', itemType: 'album', published: true });

        await expect(shareIdOf('/2001/06-15/')).resolves.toBe(shareId);
    });

    it.each([
        { what: 'a day that is not there', path: '/2001/06-17/' },
        { what: 'a year', path: '/2001/' },
        { what: 'the root', path: '/' },
        { what: 'a media item', path: '/2001/06-15/felix' },
    ])('is not found for $what, which gets no ID', async ({ path }) => {
        const response = await write('POST', `/api/share${path}`);
        await response.body?.cancel();

        expect(response.status).toBe(404);
        await expect(storedItem('/', '2001')).resolves.toMatchObject({ shareId: null });
    });
});

describe('finding a shared album', () => {
    beforeEach(async () => {
        await putDay('/2001/06-15/', { published: true });
        await putDay('/2001/06-16/');
    });

    it.each(['/2001/06-15/', '/2001/06-16/'])('answers a guest the path of %s, published or not', async (albumPath) => {
        const shareId = await shareIdOf(albumPath);

        const shared = await parseExactly(await call(`/api/share/${shareId}`), parseSharedAlbum);

        expect(shared).toStrictEqual({ path: albumPath });
    });

    it.each([
        { what: 'an ID no album has', id: '0123abcd' },
        { what: 'text that is no ID', id: 'not-an-id' },
        { what: 'an ID in capitals', id: '0123ABCD' },
        { what: 'a gallery path', id: '2001/06-15' },
        { what: 'nothing', id: '' },
    ])('is not found for $what', async ({ id }) => {
        await shareIdOf('/2001/06-15/');

        const response = await call(`/api/share/${id}`);
        await response.body?.cancel();

        expect(response.status).toBe(404);
    });
});
