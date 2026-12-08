import * as valibot from 'valibot';

// A share ID names one day album to a reader who is shown nothing else of the gallery, in a URL that says nothing of
// where the album is.

/** Crockford's base32 in lowercase: no i, l, o or u, so no two characters look alike and none differ only by case. */
export const SHARE_ID_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

export const SHARE_ID_LENGTH = 8;

const SHARE_ID = /^[0-9a-hjkmnp-tv-z]{8}$/u;

export function isShareId(text: string): boolean {
    return SHARE_ID.test(text);
}

/** What `POST /api/share/<album path>` returns. */
const shareLink = valibot.object({ shareId: valibot.string() });

/** What `GET /api/share/<id>` returns: the gallery path of the album the ID names. */
const sharedAlbum = valibot.object({ path: valibot.string() });

export type ShareLink = valibot.InferOutput<typeof shareLink>;
export type SharedAlbum = valibot.InferOutput<typeof sharedAlbum>;

/** Checks that `input`, a parsed JSON body, is a share link; throws with the first field that is not. */
export function parseShareLink(input: unknown): ShareLink {
    return valibot.parse(shareLink, input);
}

/** Checks that `input`, a parsed JSON body, is a shared album; throws with the first field that is not. */
export function parseSharedAlbum(input: unknown): SharedAlbum {
    return valibot.parse(sharedAlbum, input);
}
