import { type Query, getTableColumns, sql } from 'drizzle-orm';
import { type DrizzleD1Database, drizzle } from 'drizzle-orm/d1';
import type { SQLiteInsertBase } from 'drizzle-orm/sqlite-core';
import * as schema from './schema';
import { NOW } from './schema';

/** Drizzle over D1 or over a Sessions API session. */
export function orm(d1: D1Database | D1DatabaseSession): Orm {
    // Only a session has getBookmark(); neither class exists at runtime to test with instanceof.
    return drizzle('getBookmark' in d1 ? sessionAsDatabase(d1) : d1, { schema });
}

/**
 * Drizzle's types name D1Database, but it only calls prepare() and batch(), which a session has too. The rest of
 * D1Database throws, so a Drizzle upgrade that starts using it fails loudly.
 */
function sessionAsDatabase(session: D1DatabaseSession): D1Database {
    return {
        prepare: (query) => session.prepare(query),
        batch: async (statements) => session.batch(statements),
        exec: unsupported('exec'),
        withSession: unsupported('withSession'),
        dump: unsupported('dump'),
    };
}

function unsupported(method: string): () => never {
    return () => {
        throw new Error(`D1DatabaseSession has no ${method}()`);
    };
}

/** Drizzle over the schema, with the D1 client it wraps for the statements Drizzle cannot send. */
export type Orm = DrizzleD1Database<typeof schema> & { $client: D1Database };

/**
 * Sends the queries to D1 as one batch, one transaction on one instance, so that together they read one state of the
 * database: consecutive requests from a colo can be answered by different instances, and a write can land between
 * them. Each statement's D1 result comes back with its meta, which Drizzle's own batch drops.
 */
export async function batchRun(database: Orm, queries: readonly { toSQL: () => Query }[]): Promise<D1Result[]> {
    const statements = queries.map((query) => {
        const { sql: text, params } = query.toSQL();
        return database.$client.prepare(text).bind(...params);
    });
    return database.$client.batch(statements);
}

/** An item upsert, ready to run, await or batch. */
export type ItemUpsert = SQLiteInsertBase<typeof schema.item, 'async', D1Result>;

/** Inserts or replaces an item's fields by path; a field left out of `values` is cleared on update. */
export function upsertItem(database: Orm, values: schema.NewItem): ItemUpsert {
    const { item } = schema;
    return database
        .insert(item)
        .values(values)
        .onConflictDoUpdate({ target: [item.parentPath, item.itemName], set: ITEM_UPSERT_SET });
}

// Built from the table so a column added to `item` is overwritten by an upsert without anyone remembering to list it.
// The id and path identify the row, so they stay, as does when it was made, and the share ID, which links already sent
// out name the album by.
const KEPT_ON_UPSERT = new Set(['id', 'parentPath', 'itemName', 'createdAt', 'updatedAt', 'shareId']);
const ITEM_UPSERT_SET = {
    ...Object.fromEntries(
        Object.entries(getTableColumns(schema.item))
            .filter(([key]) => !KEPT_ON_UPSERT.has(key))
            .map(([key, column]) => [key, sql`excluded.${sql.identifier(column.name)}`]),
    ),
    updatedAt: NOW,
};

export { NOW } from './schema';
export * as schema from './schema';
