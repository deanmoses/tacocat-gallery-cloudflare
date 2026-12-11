import { parseAlbumTags, parseGalleryTags, parseTagsChanged } from '@tacocat-gallery/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { call, callAsAdmin, errorMessage, parseExactly, putDay, putItem, storedItem, write } from '../helpers';

const DAY = '/2001/06-15/';
const IMAGE = { itemType: 'media', mediaType: 'image', width: 400, height: 300 } as const;

async function tagsOf(name: string, parentPath = DAY): Promise<string[] | null> {
    const row = await storedItem(parentPath, name);
    return row?.tags?.toSorted() ?? null;
}

async function change(body: unknown, albumPath = DAY): Promise<string[]> {
    const answer = await parseExactly(await write('PATCH', `/api/tags${albumPath}`, body), parseTagsChanged);
    return answer.changed.toSorted();
}

async function seedGallery(): Promise<void> {
    await putDay(DAY, { published: true });
    await putDay('/2001/06-16/');
    await Promise.all([
        putItem({ parentPath: DAY, itemName: 'felix', ...IMAGE, tags: ['Felix', 'beach'] }),
        putItem({ parentPath: DAY, itemName: 'milo', ...IMAGE, tags: ['Milo', 'beach'] }),
        putItem({ parentPath: DAY, itemName: 'sand', ...IMAGE }),
        putItem({ parentPath: '/2001/06-16/', itemName: 'felix', ...IMAGE, tags: ['Felix'] }),
    ]);
}

describe("reading an album's tags", () => {
    beforeEach(seedGallery);

    it('answers an admin every media item of the album by name, an untagged one with none', async () => {
        const tags = await parseExactly(await callAsAdmin(`/api/tags${DAY}`), parseAlbumTags);

        expect(tags).toStrictEqual({ felix: ['Felix', 'beach'], milo: ['Milo', 'beach'], sand: [] });
    });

    it('answers nothing for an album with no media', async () => {
        await putDay('/2001/06-17/');

        const tags = await parseExactly(await callAsAdmin('/api/tags/2001/06-17/'), parseAlbumTags);

        expect(tags).toStrictEqual({});
    });

    it.each([
        { what: 'a day that is not there', path: '/2001/06-18/' },
        { what: 'a year', path: '/2001/' },
        { what: 'a media item', path: `${DAY}felix` },
    ])('is not found for $what', async ({ path }) => {
        const response = await callAsAdmin(`/api/tags${path}`);
        await response.body?.cancel();

        expect(response.status).toBe(404);
    });

    it('refuses a guest, even for a published album', async () => {
        const response = await call(`/api/tags${DAY}`);
        await response.body?.cancel();

        expect(response.status).toBe(401);
    });
});

describe("changing an album's tags", () => {
    beforeEach(seedGallery);

    it('adds a tag to the media named that lack it, and answers those it changed with a bookmark', async () => {
        const response = await write('PATCH', `/api/tags${DAY}`, {
            media: ['felix', 'milo', 'sand'],
            tag: 'Cape Cod',
            action: 'add',
        });
        const answer = await parseExactly(response, parseTagsChanged);

        expect(answer.changed.toSorted()).toStrictEqual(['felix', 'milo', 'sand']);
        expect(response.headers.get('set-cookie')).toMatch(/^__Host-d1_bookmark=\S+;/v);
        await expect(tagsOf('felix')).resolves.toStrictEqual(['Cape Cod', 'Felix', 'beach']);
        await expect(tagsOf('sand')).resolves.toStrictEqual(['Cape Cod']);
    });

    it('leaves alone, and out of its answer, media that already have the tag', async () => {
        const before = await storedItem(DAY, 'felix');

        const changed = await change({ media: ['felix', 'milo', 'sand'], tag: 'beach', action: 'add' });
        const after = await storedItem(DAY, 'felix');

        expect(changed).toStrictEqual(['sand']);
        expect(after?.updatedAt).toBe(before?.updatedAt);
    });

    it('removes a tag from the media named that have it, and leaves no tags as none', async () => {
        const changed = await change({ media: ['felix', 'sand'], tag: 'beach', action: 'remove' });
        const emptied = await change({ media: ['felix', 'sand'], tag: 'Felix', action: 'remove' });

        expect(changed).toStrictEqual(['felix']);
        expect(emptied).toStrictEqual(['felix']);
        await expect(tagsOf('felix')).resolves.toBeNull();
        await expect(tagsOf('milo')).resolves.toStrictEqual(['Milo', 'beach']);
    });

    it('touches only the album named, and passes over a name the album does not hold', async () => {
        const changed = await change({ media: ['felix', 'gone'], tag: 'Felix', action: 'remove' });

        expect(changed).toStrictEqual(['felix']);
        await expect(tagsOf('felix', '/2001/06-16/')).resolves.toStrictEqual(['Felix']);
    });

    it('makes a tag it adds findable by search', async () => {
        await change({ media: ['sand'], tag: 'quesadilla', action: 'add' });

        const found = await call('/api/search/quesadilla');
        const body = await found.text();

        expect(body).toContain(`${DAY}sand`);
    });

    it('answers no changes for an album that is there when nothing needed changing', async () => {
        await expect(change({ media: ['gone'], tag: 'beach', action: 'add' })).resolves.toStrictEqual([]);
    });

    it.each([
        { what: 'a day that is not there', path: '/2001/06-18/' },
        { what: 'a year', path: '/2001/' },
    ])('is not found for $what', async ({ path }) => {
        const response = await write('PATCH', `/api/tags${path}`, { media: ['felix'], tag: 'beach', action: 'add' });
        await response.body?.cancel();

        expect(response.status).toBe(404);
    });

    it.each([
        { what: 'no media', body: { media: [], tag: 'beach', action: 'add' }, message: 'No media to tag' },
        { what: 'no tag', body: { media: ['felix'], action: 'add' }, message: 'tag' },
        { what: 'a blank tag', body: { media: ['felix'], tag: ' ', action: 'add' }, message: 'is blank' },
        {
            what: 'neither adding nor removing',
            body: { media: ['felix'], tag: 'beach', action: 'swap' },
            message: 'action',
        },
        {
            what: 'tags by the list',
            body: { media: ['felix'], add: ['beach'], remove: [] },
            message: 'add',
        },
    ])('refuses $what', async ({ body, message }) => {
        const response = await write('PATCH', `/api/tags${DAY}`, body);

        expect(response.status).toBe(400);
        await expect(errorMessage(response)).resolves.toContain(message);
    });
});

describe("reading the gallery's tags", () => {
    beforeEach(seedGallery);

    it('answers an admin every tag with how many media carry it, most used first', async () => {
        const tags = await parseExactly(await callAsAdmin('/api/tags'), parseGalleryTags);

        expect(tags).toStrictEqual([
            { tag: 'Felix', count: 2 },
            { tag: 'beach', count: 2 },
            { tag: 'Milo', count: 1 },
        ]);
    });

    it('refuses a guest', async () => {
        const response = await call('/api/tags');
        await response.body?.cancel();

        expect(response.status).toBe(401);
    });
});
