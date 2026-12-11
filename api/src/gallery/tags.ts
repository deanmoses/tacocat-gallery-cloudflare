import { and, eq, isNotNull, not, sql } from 'drizzle-orm';
import * as valibot from 'valibot';
import { type AlbumTags, type GalleryTags, type ItemKey, type TagsChange, albumPath } from '@tacocat-gallery/shared';
import { type Orm, schema } from '../db';
import { forItemName } from './writes';

const TAGGED = valibot.array(valibot.object({ item_name: valibot.string(), tags: valibot.nullable(valibot.string()) }));
const TAG_LIST = valibot.array(valibot.string());

/** The tags of each media item in the day album at `key`, by name; empty when the album has no media or is not there. */
export async function readAlbumTags(database: Orm, key: ItemKey): Promise<{ tags: AlbumTags; meta: D1Meta }> {
    const { item } = schema;
    const result = await database
        .select({ itemName: item.itemName, tags: item.tags })
        .from(item)
        .where(and(eq(item.parentPath, albumPath(key.parentPath, key.itemName)), eq(item.itemType, 'media')))
        .run();
    const rows = valibot.parse(TAGGED, result.results);
    return {
        tags: Object.fromEntries(
            rows.map((row) => [row.item_name, row.tags === null ? [] : valibot.parse(TAG_LIST, JSON.parse(row.tags))]),
        ),
        meta: result.meta,
    };
}

const CHANGED = valibot.array(valibot.object({ item_name: valibot.string() }));

/**
 * Gives the tag to each of the album's media that `change` names and lacks it, or takes it from each that has it, and
 * answers the names of those it changed. One statement, so two admins tagging at once each change what is there when
 * theirs runs. A row the change would leave as it is, is not written, so its search index entries are not rebuilt and
 * undoing the change by those names puts back exactly what it did.
 */
export async function changeAlbumTags(
    database: Orm,
    key: ItemKey,
    change: TagsChange,
): Promise<{ changed: string[]; meta: D1Meta }> {
    const { item } = schema;
    const named = forItemName(Object.fromEntries(change.media.map((name) => [name, 1])));
    const adding = change.action === 'add';
    const tagged = sql`EXISTS (SELECT 1 FROM json_each(${item.tags}) WHERE value = ${change.tag})`;
    const result = await database
        .update(item)
        .set({
            tags: adding
                ? sql`json_insert(coalesce(${item.tags}, '[]'), '$[#]', ${change.tag})`
                : // Null when none are left, since the column refuses an empty list.
                  sql`(SELECT nullif(json_group_array(value), '[]') FROM json_each(${item.tags}) WHERE value <> ${change.tag})`,
        })
        .where(
            and(
                eq(item.parentPath, albumPath(key.parentPath, key.itemName)),
                eq(item.itemType, 'media'),
                isNotNull(named),
                adding ? not(tagged) : tagged,
            ),
        )
        .returning({ itemName: item.itemName })
        .run();
    return { changed: valibot.parse(CHANGED, result.results).map((row) => row.item_name), meta: result.meta };
}

const COUNTED = valibot.array(valibot.object({ tag: valibot.string(), count: valibot.number() }));

/**
 * Every tag in the gallery with how many media items carry it, most used first. It reads every row of the table, since
 * no index holds a tag.
 */
export async function readGalleryTags(database: Orm): Promise<{ tags: GalleryTags; meta: D1Meta }> {
    const { item } = schema;
    const result = await database
        .select({ tag: sql<string>`value`.as('tag'), count: sql<number>`count(*)`.as('count') })
        .from(sql`${item}, json_each(${item.tags})`)
        .where(isNotNull(item.tags))
        .groupBy(sql`value`)
        .orderBy(sql`count(*) DESC`, sql`value`)
        .run();
    return { tags: valibot.parse(COUNTED, result.results), meta: result.meta };
}
