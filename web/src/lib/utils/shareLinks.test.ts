import { describe, expect, it, vi } from 'vitest';
import type * as appState from '$app/state';
import { currentGalleryPath, isShareHost, shareHref, sharePathOf, shareUrl } from './shareLinks';
import { handleKeyboardNavigation } from './keyboard-navigation';
import { onShareHost } from '#lib/test-support/shareHost.ts';
import { dayAlbum, imageRecord, mediaPath } from '#lib/test-support/records.ts';

const SHARE_ID = '0123abcd';
const ALBUM_PATH = '/2001/12-31/';

const shown = vi.hoisted((): { url: URL; params: Record<string, string> } => ({
    url: new URL('https://pix.example/'),
    params: {},
}));
vi.mock(import('$app/state'), () => ({ page: shown as Partial<typeof appState.page> as typeof appState.page }));

/** Shows the page at `pathname`, routed with `params`, as the router leaves them on either host. */
function show(pathname: string, params: Record<string, string>): void {
    shown.url = new URL(pathname, 'https://site.example');
    shown.params = params;
}

describe(isShareHost, () => {
    it.each([
        { hostname: 'album.tacocat.com', expected: true },
        { hostname: 'staging-album.tacocat.com', expected: true },
        { hostname: 'album.localhost', expected: true },
        { hostname: 'pix.tacocat.com', expected: false },
        { hostname: 'staging-pix.tacocat.com', expected: false },
        { hostname: 'localhost', expected: false },
        { hostname: 'photoalbum.tacocat.com', expected: false },
        { hostname: 'pix.album.com', expected: false },
    ])('$hostname: $expected', ({ hostname, expected }) => {
        expect(isShareHost(hostname)).toBe(expected);
    });
});

describe(sharePathOf, () => {
    it.each([
        { what: 'the album', path: '/2001/12-31/', expected: '/0123abcd' },
        { what: 'the album as a link names it', path: '/2001/12-31', expected: '/0123abcd' },
        { what: 'a photo in it', path: '/2001/12-31/felix', expected: '/0123abcd/felix' },
        { what: 'its year', path: '/2001/', expected: undefined },
        { what: 'another album', path: '/2001/12-30/', expected: undefined },
        { what: 'a photo in another album', path: '/2001/12-30/felix', expected: undefined },
        { what: 'the root', path: '/', expected: undefined },
        { what: 'search', path: '/search', expected: undefined },
        { what: 'a photo’s crop page', path: '/2001/12-31/felix/crop', expected: undefined },
    ])('$what: $expected', ({ path, expected }) => {
        expect(sharePathOf(path, SHARE_ID, ALBUM_PATH)).toBe(expected);
    });
});

describe(shareHref, () => {
    it.each(['/', '/2001', '/2001/12-30', '/2001/12-31/felix', undefined])(
        'leaves %s as it is on the gallery',
        (path) => {
            show('/2001/12-31', { year: '2001', day: '12-31' });

            expect(shareHref(path)).toBe(path);
        },
    );

    it.each([
        { from: 'the album', pathname: '/0123abcd', params: { year: '2001', day: '12-31' } },
        { from: 'a photo', pathname: '/0123abcd/felix', params: { year: '2001', day: '12-31', media: 'felix' } },
    ])('maps the album’s links to share URLs from $from, and the rest to nothing', ({ pathname, params }) => {
        onShareHost();
        show(pathname, params);

        expect(
            ['/2001/12-31', '/2001/12-31/milo', '/2001', '/2001/12-30', '/', undefined].map(shareHref),
        ).toStrictEqual(['/0123abcd', '/0123abcd/milo', undefined, undefined, undefined, undefined]);
    });

    it('maps every link to nothing on a share host’s page that shows no album', () => {
        onShareHost();
        show('/search', {});

        expect(['/', '/2001/12-31', '/search'].map(shareHref)).toStrictEqual([undefined, undefined, undefined]);
    });
});

describe(shareUrl, () => {
    it.each([
        { scheme: 'https', host: 'pix.tacocat.com', shareHostname: 'album.tacocat.com' },
        { scheme: 'https', host: 'staging-pix.tacocat.com', shareHostname: 'staging-album.tacocat.com' },
        { scheme: 'http', host: 'localhost:8787', shareHostname: 'album.localhost:8787' },
        { scheme: 'http', host: 'localhost:5173', shareHostname: 'album.localhost:5173' },
    ])('from $host: $shareHostname, by $scheme as the gallery is', ({ scheme, host, shareHostname }) => {
        const link = shareUrl(new URL(`${scheme}://${host}/2001/12-31`), SHARE_ID);

        expect(link).toBe(`${scheme}://${shareHostname}/0123abcd`);
        expect(isShareHost(new URL(link).hostname)).toBe(true);
    });
});

describe('the arrow keys on a share host', () => {
    const album = dayAlbum(['a', 'b', 'c'].map((name) => imageRecord({ path: mediaPath(name), itemName: name })));
    // Only the shared album is ever in memory: its year is not fetched.
    const getAlbum = (path: string): typeof album | undefined => (path === ALBUM_PATH ? album : undefined);

    /** Where `key` leads from the page being shown, as the root layout works it out. */
    function pressed(key: string): string | undefined {
        const from = currentGalleryPath();
        return from === undefined ? undefined : shareHref(handleKeyboardNavigation(key, from, getAlbum) ?? undefined);
    }

    it.each([
        { from: 'the album', pathname: '/0123abcd', media: undefined, key: 'ArrowDown', goesTo: '/0123abcd/a' },
        { from: 'the album', pathname: '/0123abcd', media: undefined, key: 'ArrowUp', goesTo: undefined },
        { from: 'the album', pathname: '/0123abcd', media: undefined, key: 'ArrowLeft', goesTo: undefined },
        { from: 'the album', pathname: '/0123abcd', media: undefined, key: 'ArrowRight', goesTo: undefined },
        { from: 'a photo', pathname: '/0123abcd/b', media: 'b', key: 'ArrowLeft', goesTo: '/0123abcd/a' },
        { from: 'a photo', pathname: '/0123abcd/b', media: 'b', key: 'ArrowRight', goesTo: '/0123abcd/c' },
        { from: 'a photo', pathname: '/0123abcd/b', media: 'b', key: 'ArrowUp', goesTo: '/0123abcd' },
        { from: 'the last photo', pathname: '/0123abcd/c', media: 'c', key: 'ArrowRight', goesTo: undefined },
    ])('$key from $from goes to $goesTo', ({ pathname, media, key, goesTo }) => {
        onShareHost();
        show(pathname, { year: '2001', day: '12-31', ...(media !== undefined && { media }) });

        expect(pressed(key)).toBe(goesTo);
    });

    it('go nowhere from a page that shows no album', () => {
        onShareHost();
        show('/search', {});

        expect(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].map(pressed)).toStrictEqual([
            undefined,
            undefined,
            undefined,
            undefined,
        ]);
    });
});
