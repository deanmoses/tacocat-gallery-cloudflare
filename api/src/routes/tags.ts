import {
    API,
    API_BODIES,
    type AlbumTags,
    type GalleryTags,
    type ItemKey,
    type TagsChanged,
    albumKey,
    isDayAlbumPath,
} from '@tacocat-gallery/shared';
import { currentAdmin } from '../auth/passkeys';
import { orm } from '../db';
import { d1Header } from '../db/timing';
import { albumExists } from '../gallery/albums';
import { changeAlbumTags, readAlbumTags, readGalleryTags } from '../gallery/tags';
import { parsedBody } from '../http/body';
import { bookmarkHeaders, requestBookmark } from '../http/bookmark';
import { pathAfter } from '../http/paths';
import { failure, json, notFound } from '../http/responses';

/** The day album a tags request names, or the answer for a path that is not one. */
function taggedAlbum(request: Request): { path: string; key: ItemKey } | Response {
    const path = pathAfter(new URL(request.url), API.readAlbumTags.prefix);
    const key = isDayAlbumPath(path) ? albumKey(path) : null;
    return key === null ? notFound() : { path, key };
}

/**
 * `GET /api/tags/<album path>` answers an admin the tags of each media item in a day album. Tags are an admin's alone,
 * so the album read, which a guest downloads, carries none.
 */
export async function albumTagsRoute(request: Request, env: Env): Promise<Response> {
    if ((await currentAdmin(request, env)) === null) {
        return failure(401, 'Unauthorized');
    }
    const album = taggedAlbum(request);
    if (album instanceof Response) {
        return album;
    }
    const database = orm(env.DB.withSession(requestBookmark(request) ?? 'first-unconstrained'));
    const started = performance.now();
    const read = await readAlbumTags(database, album.key);
    if (Object.keys(read.tags).length === 0 && !(await albumExists(database, album.path, true)).exists) {
        return notFound(`Album not found: [${album.path}]`);
    }
    return json(read.tags satisfies AlbumTags, 200, {
        'x-d1': d1Header(read.meta, performance.now() - started),
        'cache-control': 'private, no-store',
    });
}

/**
 * `PATCH /api/tags/<album path>` with `{ media, tag, action }` adds a tag to the media named or removes it, and answers
 * the names of those it changed. A name the album does not hold is passed over, since the page that sent it may be
 * older than a rename or a delete.
 */
export async function changeAlbumTagsRoute(request: Request, env: Env): Promise<Response> {
    const album = taggedAlbum(request);
    if (album instanceof Response) {
        return album;
    }
    const body = await parsedBody(request, API_BODIES.changeAlbumTags);
    if ('response' in body) {
        return body.response;
    }
    const session = env.DB.withSession('first-primary');
    const started = performance.now();
    const write = await changeAlbumTags(orm(session), album.key, body.output);
    if (write.changed.length === 0 && !(await albumExists(orm(session), album.path, true)).exists) {
        return notFound(`Album not found: [${album.path}]`);
    }
    return json({ changed: write.changed } satisfies TagsChanged, 200, {
        ...bookmarkHeaders(session),
        'x-d1': d1Header(write.meta, performance.now() - started),
    });
}

/** `GET /api/tags` answers an admin every tag in the gallery with its use count, for the tag editor to suggest from. */
export async function galleryTagsRoute(request: Request, env: Env): Promise<Response> {
    if ((await currentAdmin(request, env)) === null) {
        return failure(401, 'Unauthorized');
    }
    const started = performance.now();
    const read = await readGalleryTags(orm(env.DB.withSession('first-unconstrained')));
    return json(read.tags satisfies GalleryTags, 200, { 'x-d1': d1Header(read.meta, performance.now() - started) });
}
