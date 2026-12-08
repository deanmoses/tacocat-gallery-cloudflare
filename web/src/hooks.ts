import type { Reroute } from '@sveltejs/kit/hooks';
import { API, apiUrl, hrefOf, isDayAlbumPath, isShareId, parseSharedAlbum } from '@tacocat-gallery/shared';
import { shareHost } from '#lib/utils/shareLinks.ts';

/** A path no route matches, so the page it names is Page not found. */
const NO_ROUTE = '/no-such-page';

/** The album each share ID names, or null for an ID that names none, kept since every photo's URL asks again. */
const sharedAlbums = new Map<string, Promise<string | null>>();

async function fetchSharedAlbum(shareId: string, fetch: typeof globalThis.fetch): Promise<string | null> {
    const response = await fetch(apiUrl(API.sharedAlbum, `/${shareId}`), { headers: { accept: 'application/json' } });
    if (response.status === 404) {
        return null;
    }
    if (!response.ok) {
        throw new Error(`Looking up the shared album answered ${response.status}`);
    }
    const { path } = parseSharedAlbum(await response.json());
    return isDayAlbumPath(path) ? path : null;
}

async function sharedAlbum(shareId: string, fetch: typeof globalThis.fetch): Promise<string | null> {
    let lookup = sharedAlbums.get(shareId);
    if (lookup === undefined) {
        lookup = fetchSharedAlbum(shareId, fetch);
        sharedAlbums.set(shareId, lookup);
    }
    try {
        return await lookup;
    } catch (error) {
        // A lookup that failed is asked again by the next navigation.
        sharedAlbums.delete(shareId);
        console.error(`Error looking up shared album [${shareId}]:`, error);
        return null;
    }
}

/**
 * On a share host a URL is `/<share ID>` or `/<share ID>/<photo>`, which this answers as the gallery path of the
 * album the ID names, or of the photo in it, so the gallery's own routes render it under the share URL. Every other
 * URL there is no page at all. On the gallery every URL means what it says.
 */
export const reroute: Reroute = async ({ url, fetch }) => (shareHost.isolated ? sharedRoute(url, fetch) : undefined);

async function sharedRoute(url: URL, fetch: typeof globalThis.fetch): Promise<string> {
    const [, shareId = '', media = '', ...deeper] = url.pathname.split('/');
    if (!isShareId(shareId) || deeper.length > 0) {
        return NO_ROUTE;
    }
    const albumPath = await sharedAlbum(shareId, fetch);
    if (albumPath === null) {
        return NO_ROUTE;
    }
    return media === '' ? hrefOf(albumPath) : `${albumPath}${media}`;
}
