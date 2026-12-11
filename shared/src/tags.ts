import * as valibot from 'valibot';

/** What `GET /api/tags/<album path>` returns: the tags of each media item in the album, by its name, none as `[]`. */
const albumTags = valibot.record(valibot.string(), valibot.array(valibot.string()));

/** What `PATCH /api/tags/<album path>` returns: the names of the media items whose tags it changed. */
const tagsChanged = valibot.object({ changed: valibot.array(valibot.string()) });

/** What `GET /api/tags` returns: every tag in the gallery with how many media items carry it, most used first. */
const galleryTags = valibot.array(valibot.object({ tag: valibot.string(), count: valibot.number() }));

export type AlbumTags = valibot.InferOutput<typeof albumTags>;
export type TagsChanged = valibot.InferOutput<typeof tagsChanged>;
export type GalleryTags = valibot.InferOutput<typeof galleryTags>;

/** Checks that `input`, a parsed JSON body, is an album's tags; throws with the first field that is not. */
export function parseAlbumTags(input: unknown): AlbumTags {
    return valibot.parse(albumTags, input);
}

/** Checks that `input`, a parsed JSON body, is the answer to a tag change; throws with the first field that is not. */
export function parseTagsChanged(input: unknown): TagsChanged {
    return valibot.parse(tagsChanged, input);
}

/** Checks that `input`, a parsed JSON body, is the gallery's tags; throws with the first field that is not. */
export function parseGalleryTags(input: unknown): GalleryTags {
    return valibot.parse(galleryTags, input);
}
