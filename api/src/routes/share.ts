import { API, type ShareLink, type SharedAlbum, albumKey, isDayAlbumPath, isShareId } from '@tacocat-gallery/shared';
import { orm } from '../db';
import { d1Header } from '../db/timing';
import { newShareId, shareAlbum, sharedAlbumPath } from '../gallery/share';
import { pathAfter } from '../http/paths';
import { json, notFound } from '../http/responses';

/**
 * `POST /api/share/<path>` answers the day album's share ID, making one if it has none. A new ID that another album
 * already has fails the unique index and answers 500; the next request draws another.
 */
export async function shareAlbumRoute(request: Request, env: Env): Promise<Response> {
    const path = pathAfter(new URL(request.url), API.shareAlbum.prefix);
    const key = isDayAlbumPath(path) ? albumKey(path) : null;
    if (key === null) {
        return notFound();
    }
    const started = performance.now();
    const { shareId, meta } = await shareAlbum(orm(env.DB.withSession('first-primary')), key, newShareId());
    return shareId === null
        ? notFound(`Album not found: [${path}]`)
        : json({ shareId } satisfies ShareLink, 200, { 'x-d1': d1Header(meta, performance.now() - started) });
}

/**
 * `GET /api/share/<id>` answers the path of the album the ID names, whether or not the album is published: the album's
 * own read decides who sees it.
 */
export async function sharedAlbumRoute(request: Request, env: Env): Promise<Response> {
    const shareId = pathAfter(new URL(request.url), `${API.sharedAlbum.prefix}/`);
    if (!isShareId(shareId)) {
        return notFound();
    }
    let found = await sharedAlbumPath(orm(env.DB.withSession('first-unconstrained')), shareId);
    // A link is often opened seconds after it was made, before every replica has the ID, and the request carries no
    // bookmark, since the admin who made it is on another host. So only the primary may say an ID names nothing.
    if (found.path === null) {
        found = await sharedAlbumPath(orm(env.DB.withSession('first-primary')), shareId);
    }
    return found.path === null ? notFound() : json({ path: found.path } satisfies SharedAlbum);
}
