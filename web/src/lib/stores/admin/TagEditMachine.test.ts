import { type SvelteToastOptions, toast } from '@zerodevx/svelte-toast';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TagLoadStatus, tagEditMachine } from './TagEditMachine.svelte';
import { fakeServer, jsonResponse } from '#lib/test-support/http.ts';

const ALBUM = '/2001/12-31/';
const TAGS_ROUTE = '/api/tags/2001/12-31/';
const GALLERY_ROUTE = '/api/tags';
const TAGS = { felix: ['Felix', 'beach'], milo: ['Milo'], sand: [] };

type Server = ReturnType<typeof fakeServer>;

/** A server holding the album's tags, which answers each change as having changed `changed`, in turn */
function server(...changed: string[][]): Server {
    const routes = fakeServer();
    routes.get(TAGS_ROUTE, jsonResponse(TAGS));
    routes.get(
        GALLERY_ROUTE,
        jsonResponse([
            { tag: 'trip', count: 9 },
            { tag: 'beach', count: 4 },
        ]),
    );
    if (changed.length > 0) {
        routes.patch(TAGS_ROUTE, ...changed.map((names) => jsonResponse({ changed: names })));
    }
    return routes;
}

async function opened(): Promise<void> {
    tagEditMachine.open(ALBUM);
    await vi.waitFor(() => {
        expect(tagEditMachine.status).toBe(TagLoadStatus.LOADED);
    });
}

async function saved(): Promise<void> {
    await vi.waitFor(() => {
        expect(tagEditMachine.saving).toBe(false);
    });
}

function changes(routes: Server): unknown[] {
    return routes.calls.filter((call) => call.method === 'PATCH').map((call) => call.body);
}

function tagsOf(name: string): string[] {
    return [...(tagEditMachine.tags.get(name) ?? [])].toSorted((first, second) => first.localeCompare(second));
}

function toasts(): (string | undefined)[] {
    let messages: (string | undefined)[] = [];
    const unsubscribe = toast.subscribe((pushed: SvelteToastOptions[]) => {
        messages = pushed.map((each) => each.msg);
    });
    unsubscribe();
    return messages;
}

describe('tagEditMachine', () => {
    beforeEach(() => {
        toast.pop(0);
    });

    describe('open', () => {
        it("reads the album's tags, and the gallery's with their counts for suggestions", async () => {
            server();

            await opened();

            expect(Object.fromEntries(tagEditMachine.tags)).toStrictEqual(TAGS);

            await vi.waitFor(() => {
                expect(tagEditMachine.galleryTags).toStrictEqual([
                    { tag: 'trip', count: 9 },
                    { tag: 'beach', count: 4 },
                ]);
            });
        });

        it('reports tags that could not be read, with what the server said', async () => {
            const routes = fakeServer();
            routes.get(TAGS_ROUTE, jsonResponse({ errorMessage: 'Album not found' }, 404));
            routes.get(GALLERY_ROUTE, jsonResponse([]));

            tagEditMachine.open(ALBUM);

            await vi.waitFor(() => {
                expect(tagEditMachine.status).toBe(TagLoadStatus.ERROR_LOADING);
            });

            expect(toasts()).toStrictEqual(['Error loading tags: Album not found']);
        });

        it('opens without complaint when the gallery tags, which only suggest, cannot be read', async () => {
            const routes = fakeServer();
            routes.get(TAGS_ROUTE, jsonResponse(TAGS));
            routes.get(GALLERY_ROUTE, jsonResponse({ errorMessage: 'Server Error' }, 500));

            await opened();

            expect(Object.fromEntries(tagEditMachine.tags)).toStrictEqual(TAGS);
            expect(toasts()).toStrictEqual([]);
        });
    });

    describe('addTags', () => {
        it('shows a tag at once on the photos that lack it, and asks the server for those alone', async () => {
            const routes = server(['milo', 'sand']);
            await opened();

            tagEditMachine.addTags(['felix', 'milo', 'sand'], ['beach']);

            expect(tagsOf('milo')).toStrictEqual(['beach', 'Milo']);
            expect(tagsOf('felix')).toStrictEqual(['beach', 'Felix']);
            expect(tagEditMachine.saving).toBe(true);

            await saved();

            expect(changes(routes)).toStrictEqual([{ media: ['milo', 'sand'], tag: 'beach', action: 'add' }]);
        });

        it('describes the change only once it has saved', async () => {
            server(['sand']);
            await opened();

            tagEditMachine.addTags(['sand', 'milo'], ['beach', 'Cape Cod']);

            expect(tagEditMachine.savedLabel).toBeUndefined();

            await saved();

            expect(tagEditMachine.savedLabel).toBe('Added beach, Cape Cod to 2 items');
        });

        it('sends each tag as its own change, in the order made, one at a time', async () => {
            const routes = server(['sand'], ['sand'], ['felix']);
            await opened();

            tagEditMachine.addTags(['sand'], ['beach', 'sunset']);
            tagEditMachine.removeTag(['felix'], 'Felix');

            await saved();

            expect(changes(routes)).toStrictEqual([
                { media: ['sand'], tag: 'beach', action: 'add' },
                { media: ['sand'], tag: 'sunset', action: 'add' },
                { media: ['felix'], tag: 'Felix', action: 'remove' },
            ]);
        });

        it('does nothing, with nothing to undo, when every photo already has the tag', async () => {
            const routes = server();
            await opened();

            tagEditMachine.addTags(['felix'], ['beach']);

            expect(tagEditMachine.saving).toBe(false);
            expect(tagEditMachine.canUndo).toBe(false);
            expect(changes(routes)).toStrictEqual([]);
        });
    });

    describe('removeTag', () => {
        it('takes the tag from the photos that have it, and says how many were selected', async () => {
            const routes = server(['felix']);
            await opened();

            tagEditMachine.removeTag(['felix', 'sand'], 'beach');

            expect(tagsOf('felix')).toStrictEqual(['Felix']);

            await saved();

            expect(changes(routes)).toStrictEqual([{ media: ['felix'], tag: 'beach', action: 'remove' }]);
            expect(tagEditMachine.savedLabel).toBe('Removed beach from 2 items');
        });
    });

    describe('undo', () => {
        it('reverses a change on the photos it changed, leaving one that had the tag already', async () => {
            const routes = server(['milo', 'sand'], ['milo', 'sand']);
            await opened();
            tagEditMachine.addTags(['felix', 'milo', 'sand'], ['beach']);
            await saved();

            tagEditMachine.undo();

            expect(tagsOf('felix')).toStrictEqual(['beach', 'Felix']);
            expect(tagsOf('milo')).toStrictEqual(['Milo']);

            await saved();

            expect(changes(routes).at(-1)).toStrictEqual({ media: ['milo', 'sand'], tag: 'beach', action: 'remove' });
            expect(tagEditMachine.canUndo).toBe(false);
            expect(tagEditMachine.savedLabel).toBeUndefined();
        });

        // Someone else tagged sand with beach after this page read it, so this page's change did not change it
        it('reverses only what the server says the change changed, even when asked before the change has saved', async () => {
            const routes = server(['milo'], ['milo']);
            await opened();

            tagEditMachine.addTags(['milo', 'sand'], ['beach']);
            tagEditMachine.undo();
            await saved();

            expect(changes(routes)).toStrictEqual([
                { media: ['milo', 'sand'], tag: 'beach', action: 'add' },
                { media: ['milo'], tag: 'beach', action: 'remove' },
            ]);
        });

        it('steps back through every change, describing the one before it each time', async () => {
            server(['sand'], ['felix'], ['felix'], ['sand']);
            await opened();
            tagEditMachine.addTags(['sand'], ['beach']);
            tagEditMachine.removeTag(['felix'], 'Felix');
            await saved();

            tagEditMachine.undo();
            await saved();

            expect(tagEditMachine.savedLabel).toBe('Added beach to 1 item');
            expect(tagsOf('felix')).toStrictEqual(['beach', 'Felix']);

            tagEditMachine.undo();
            await saved();

            expect(Object.fromEntries(tagEditMachine.tags)).toMatchObject({ sand: [] });
            expect(tagEditMachine.canUndo).toBe(false);
        });
    });

    describe('a save the server refuses', () => {
        it("says why, drops the changes behind it and reads the album's tags again", async () => {
            const routes = server();
            routes.patch(TAGS_ROUTE, jsonResponse({ errorMessage: 'Album not found' }, 404));
            await opened();

            tagEditMachine.addTags(['sand'], ['beach']);
            tagEditMachine.addTags(['milo'], ['beach']);

            await vi.waitFor(() => {
                expect(tagsOf('sand')).toStrictEqual([]);
            });

            expect(changes(routes)).toHaveLength(1);
            expect(tagsOf('milo')).toStrictEqual(['Milo']);
            expect(toasts()).toStrictEqual(['Error saving tags: Album not found']);
            expect(tagEditMachine.canUndo).toBe(false);
            expect(tagEditMachine.saving).toBe(false);
        });

        // The read that follows a refused save is slow, and a change is made and saved while it is on its way
        it('reads the tags again when a change was made and saved since they were asked for', async () => {
            const routes = server();
            const slowRead = Promise.withResolvers<Response>();
            routes.get(
                TAGS_ROUTE,
                jsonResponse(TAGS),
                async () => slowRead.promise,
                jsonResponse({ ...TAGS, milo: ['Milo', 'trip'] }),
            );
            routes.patch(
                TAGS_ROUTE,
                jsonResponse({ errorMessage: 'Server Error' }, 500),
                jsonResponse({ changed: ['milo'] }),
            );
            await opened();
            tagEditMachine.addTags(['sand'], ['beach']);
            await saved();

            tagEditMachine.addTags(['milo'], ['trip']);
            await saved();
            slowRead.resolve(jsonResponse(TAGS));

            await vi.waitFor(() => {
                expect(
                    routes.calls.filter((call) => call.method === 'GET' && call.pathname === TAGS_ROUTE),
                ).toHaveLength(3);
            });

            expect(tagsOf('milo')).toStrictEqual(['Milo', 'trip']);
        });

        it('tells an admin whose session lapsed to log back in', async () => {
            const routes = server();
            routes.patch(TAGS_ROUTE, jsonResponse({ errorMessage: 'Unauthorized' }, 401));
            await opened();

            tagEditMachine.addTags(['sand'], ['beach']);
            await saved();

            expect(toasts()).toStrictEqual(['Error saving tags: Your session has expired; please log back in.']);
        });
    });
});
