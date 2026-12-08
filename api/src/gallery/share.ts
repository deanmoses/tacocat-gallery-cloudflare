import { and, eq, ne, sql } from 'drizzle-orm';
import * as valibot from 'valibot';
import { type ItemKey, SHARE_ID_ALPHABET, SHARE_ID_LENGTH, albumPath } from '@tacocat-gallery/shared';
import { type Orm, schema } from '../db';
import { isKey } from './writes';

/** A share ID no one could guess: each character is five random bits, and a byte's value is spread evenly over 32. */
export function newShareId(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(SHARE_ID_LENGTH));
    return Array.from(bytes, (byte) => SHARE_ID_ALPHABET.charAt(byte % SHARE_ID_ALPHABET.length)).join('');
}

const SHARED = valibot.array(valibot.object({ share_id: valibot.string() }));

/**
 * The share ID of the day album at `key`, which becomes `candidate` if the album had none; null if there is no such
 * album. One statement, so two admins asking at once are given the same ID.
 */
export async function shareAlbum(
    database: Orm,
    key: ItemKey,
    candidate: string,
): Promise<{ shareId: string | null; meta: D1Meta }> {
    const { item } = schema;
    const result = await database
        .update(item)
        .set({ shareId: sql`coalesce(${item.shareId}, ${candidate})` })
        .where(and(isKey(item, key), eq(item.itemType, 'album'), ne(item.parentPath, '/')))
        .returning({ shareId: item.shareId })
        .run();
    const [shared] = valibot.parse(SHARED, result.results);
    return { shareId: shared?.share_id ?? null, meta: result.meta };
}

const NAMED = valibot.array(valibot.object({ parent_path: valibot.string(), item_name: valibot.string() }));

/** The path of the album `shareId` names, published or not, or null if it names none. */
export async function sharedAlbumPath(database: Orm, shareId: string): Promise<{ path: string | null; meta: D1Meta }> {
    const { item } = schema;
    const result = await database
        .select({ parentPath: item.parentPath, itemName: item.itemName })
        .from(item)
        .where(eq(item.shareId, shareId))
        .run();
    const [named] = valibot.parse(NAMED, result.results);
    return { path: named === undefined ? null : albumPath(named.parent_path, named.item_name), meta: result.meta };
}
