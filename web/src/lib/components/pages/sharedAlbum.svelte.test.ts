import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type * as appState from '$app/state';
import { render } from '#lib/test-support/render.svelte.ts';
import { onShareHost } from '#lib/test-support/shareHost.ts';
import { resetAlbumState, seedLoadedAlbum } from '#lib/test-support/albumState.ts';
import { albumRecord, imageRecord, mediaPath } from '#lib/test-support/records.ts';
import { albumState } from '#lib/stores/AlbumState.svelte.ts';
import { AlbumLoadStatus } from '#lib/models/album.ts';
import { detailImageUrl, siteTitle, thumbnailUrl } from '#lib/utils/config.ts';
import { getMedia } from '#lib/utils/albumNavigation.ts';
import type { Album, Media } from '#lib/models/GalleryItemInterfaces.ts';
import DayAlbumPage from './album/day/DayAlbumPage.svelte';
import DayAlbumRouting from './album/day/DayAlbumRouting.svelte';
import AlbumLoadingPage from './album/AlbumLoadingPage.svelte';
import MediaPage from './media/MediaPage.svelte';
import MediaRouting from './media/MediaRouting.svelte';

/**
 * What a reader sent a share link sees: the gallery's own pages for one album and its photos, under share URLs, with
 * nothing on them that leads anywhere else in the gallery.
 */
const shown = vi.hoisted((): { url: URL; params: Record<string, string> } => ({
    url: new URL('https://album.example/0123abcd'),
    params: { year: '2001', day: '12-31' },
}));
vi.mock(import('$app/state'), () => ({ page: shown as Partial<typeof appState.page> as typeof appState.page }));

const DESCRIPTION =
    '<p>The day after <a href="/2001/12-30">the party</a>, with <a href="https://example.com/cake">this cake</a></p>';
const PHOTOS = ['a', 'b', 'c'].map((name) =>
    imageRecord({ path: mediaPath(name), itemName: name, title: name.toUpperCase(), description: DESCRIPTION }),
);
const ALBUM = albumRecord({
    path: '/2001/12-31/',
    parentPath: '/2001/',
    itemName: '12-31',
    description: DESCRIPTION,
    published: true,
    children: PHOTOS,
});
// In memory beside it, as it never is for this reader, so that a link to it would be drawn if one could be.
const YEAR = albumRecord({
    children: ['12-30', '12-31'].map((day) =>
        albumRecord({ path: `/2001/${day}/`, parentPath: '/2001/', itemName: day }),
    ),
});

function photoNamed(album: Album, name: string): Media {
    const media = getMedia(album, mediaPath(name));
    if (media === undefined) throw new Error(`No photo named ${name}`);
    return media;
}

/** Where every link on the page leads, by its accessible name. */
function links(): Record<string, string | null> {
    return Object.fromEntries(
        page
            .getByRole('link')
            .elements()
            .map((link) => [link.getAttribute('title') ?? link.textContent.trim(), link.getAttribute('href')]),
    );
}

/** The image each thumbnail shows; a thumbnail's image is decoration beside its title, so it has no role to find it by. */
function thumbnailSources(): (string | null | undefined)[] {
    return page
        .getByTestId('thumbnail')
        .elements()
        .map((thumbnail) => thumbnail.querySelector('img')?.getAttribute('src'));
}

describe('a shared album', () => {
    beforeEach(() => {
        resetAlbumState();
        onShareHost();
        shown.url = new URL('https://album.example/0123abcd');
        shown.params = { year: '2001', day: '12-31' };
        seedLoadedAlbum(YEAR);
    });

    it('links its photos by share URL and nothing else, but the links out of the gallery its description holds', () => {
        const { album } = seedLoadedAlbum(ALBUM);

        render(DayAlbumPage, { album });

        expect(new Set(Object.values(links()))).toStrictEqual(
            new Set(['/0123abcd/a', '/0123abcd/b', '/0123abcd/c', 'https://example.com/cake']),
        );
        expect(page.getByRole('navigation').elements()).toHaveLength(0);
        expect(links()).not.toHaveProperty('the party');
    });

    it.each([
        { what: 'the album', show: (): unknown => render(DayAlbumPage, { album: seedLoadedAlbum(ALBUM).album }) },
        { what: 'the album while it loads', show: (): unknown => render(AlbumLoadingPage, {}) },
    ])('does not name the family in the header of $what', ({ show }) => {
        show();

        expect(page.getByText(siteTitle()).elements()).toHaveLength(0);
    });

    it('shows the images the gallery shows for it', () => {
        const { album } = seedLoadedAlbum(ALBUM);

        render(DayAlbumPage, { album });

        expect(thumbnailSources()).toStrictEqual(PHOTOS.map((photo) => thumbnailUrl(photo.path, photo.versionId)));
    });

    it.each([
        { what: 'the first photo', name: 'a', prev: '', next: '/0123abcd/b' },
        { what: 'a photo between two', name: 'b', prev: '/0123abcd/a', next: '/0123abcd/c' },
        { what: 'the last photo', name: 'c', prev: '/0123abcd/b', next: '' },
    ])('links $what to its neighbours and up to the album, by share URL', ({ name, prev, next }) => {
        shown.url = new URL(`https://album.example/0123abcd/${name}`);
        shown.params = { year: '2001', day: '12-31', media: name };
        const { album } = seedLoadedAlbum(ALBUM);
        const media = photoNamed(album, name);

        render(MediaPage, { album, media });

        expect(['Previous', 'Next', 'this cake'].map((link) => links()[link])).toStrictEqual([
            prev,
            next,
            'https://example.com/cake',
        ]);
        expect(page.getByRole('link', { name: album.title }).element().getAttribute('href')).toBe('/0123abcd');
        expect(links()).not.toHaveProperty('the party');
        expect(page.getByRole('img', { name: media.title }).element().getAttribute('src')).toBe(
            detailImageUrl(media.path, media.versionId, { width: 4032, height: 3024 }),
        );
    });

    it.each([
        {
            what: 'an album that is not there, or not published',
            show: (): void => {
                albumState.albums.set(ALBUM.path, { loadStatus: AlbumLoadStatus.DOES_NOT_EXIST });
                render(DayAlbumRouting, { albumPath: ALBUM.path });
            },
            says: 'Album does not exist.',
        },
        {
            what: 'a photo that is not in the album',
            show: (): void => {
                seedLoadedAlbum(ALBUM);
                render(MediaRouting, { albumPath: ALBUM.path, mediaPath: mediaPath('z'), media: undefined });
            },
            says: 'Media not found',
        },
    ])('offers no way home from $what', async ({ show, says }) => {
        show();

        await expect.element(page.getByText(says)).toBeVisible();
        expect(page.getByRole('link').elements()).toHaveLength(0);
    });

    it('draws no nav row while the album loads, as it will have none once loaded', () => {
        render(AlbumLoadingPage, {});

        expect(page.getByRole('link').elements()).toHaveLength(0);
    });
});

describe('the same pages on the gallery', () => {
    beforeEach(() => {
        resetAlbumState();
        shown.url = new URL('https://pix.example/2001/12-31');
        shown.params = { year: '2001', day: '12-31' };
    });

    it('link the album to its photos, its neighbour, its year, search and whatever its description names', () => {
        seedLoadedAlbum(YEAR);
        const { album } = seedLoadedAlbum(ALBUM);

        render(DayAlbumPage, { album });

        expect(new Set(Object.values(links()))).toStrictEqual(
            new Set([
                '/2001/12-31/a',
                '/2001/12-31/b',
                '/2001/12-31/c',
                '/2001/12-30',
                '/2001',
                '',
                '/search?returnPath=%2F2001%2F12-31',
                'https://example.com/cake',
            ]),
        );
    });

    it('name the family in the header', () => {
        const { album } = seedLoadedAlbum(ALBUM);

        render(DayAlbumPage, { album });

        expect(page.getByText(siteTitle()).elements()).toHaveLength(1);
    });

    it('offer the way home from an album that is not there', async () => {
        albumState.albums.set(ALBUM.path, { loadStatus: AlbumLoadStatus.DOES_NOT_EXIST });

        render(DayAlbumRouting, { albumPath: ALBUM.path });

        await expect.element(page.getByText('Album does not exist.')).toBeVisible();
        expect(Object.values(links())).toContain('/');
    });
});
