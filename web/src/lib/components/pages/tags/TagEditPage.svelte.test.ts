import { toast } from '@zerodevx/svelte-toast';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { goto } from '$app/navigation';
import TagEditPage from './TagEditPage.svelte';
import toAlbum from '#lib/models/impl/AlbumCreator.ts';
import '#lib/test-support/globalStyles.ts';
import { fakeServer, jsonResponse } from '#lib/test-support/http.ts';
import { albumRecord, imageRecord, mediaPath } from '#lib/test-support/records.ts';
import { render } from '#lib/test-support/render.svelte.ts';

const ALBUM_PATH = '/2001/12-31/';
const TAGS_ROUTE = '/api/tags/2001/12-31/';
const TAGS = { felix: ['Felix', 'beach'], milo: ['Milo', 'beach'], sand: [] };

vi.mock(import('$app/navigation'), () => ({ goto: vi.fn<typeof goto>().mockResolvedValue() }));

type Server = ReturnType<typeof fakeServer>;

function photo(itemName: string): ReturnType<typeof imageRecord> {
    return imageRecord({ path: mediaPath(itemName), itemName, title: `Photo ${itemName}` });
}

/** The editor over an album of three photos, once it has read their tags */
async function editor(): Promise<Server> {
    const server = fakeServer();
    server.get(TAGS_ROUTE, jsonResponse(TAGS));
    server.get(
        '/api/tags',
        jsonResponse([
            { tag: 'Cape Cod', count: 40 },
            { tag: 'camping', count: 9 },
        ]),
    );
    const album = toAlbum(
        albumRecord({
            path: ALBUM_PATH,
            parentPath: '/2001/',
            itemName: '12-31',
            children: ['felix', 'milo', 'sand'].map(photo),
        }),
    );
    render(TagEditPage, { album });

    await expect.element(tagCount('felix')).toHaveTextContent('2');

    return server;
}

function option(name: string): ReturnType<typeof page.getByRole> {
    return page.getByRole('option', { name: `Photo ${name}` });
}

function tagCount(name: string): ReturnType<typeof page.getByLabelText> {
    return option(name).getByLabelText(/tags$/v);
}

function checkbox(tag: string): HTMLInputElement {
    return page.getByRole('checkbox', { name: tag }).element() as HTMLInputElement;
}

function changes(server: Server): unknown[] {
    return server.calls.filter((call) => call.method === 'PATCH').map((call) => call.body);
}

const field = page.getByLabelText('Add tags to selected');
const add = page.getByRole('button', { name: 'Add', exact: true });
const status = page.getByRole('status');

describe(TagEditPage, () => {
    beforeEach(async () => {
        // The phone's test leaves its viewport behind when it fails
        await page.viewport(1280, 800);
        vi.mocked(goto).mockClear();
        toast.pop(0);
    });

    it('titles the window with the day being tagged', async () => {
        await editor();

        expect(document.title).toBe('Tags • December 31, 2001');
    });

    it('offers nothing to tag until a photo is selected', async () => {
        await editor();

        await expect.element(page.getByText('Nothing selected. Click or drag across items, or select')).toBeVisible();
        await expect.element(field).toBeDisabled();
        await expect.element(page.getByRole('complementary', { name: 'Tags' }).getByText('beach')).toBeVisible();
        expect(page.getByRole('checkbox').elements()).toHaveLength(0);
    });

    it("lists the album's tags, each checked, dashed or empty by how many selected photos have it", async () => {
        await editor();

        await page.getByRole('button', { name: 'All', exact: true }).click();

        await expect.element(page.getByText('3 selected. Select')).toBeVisible();
        expect(checkbox('beach').indeterminate).toBe(true);
        expect(checkbox('Felix').indeterminate).toBe(true);

        await option('sand').click();

        expect(checkbox('beach').indeterminate).toBe(false);
        expect(checkbox('beach').checked).toBe(false);

        await option('felix').click();

        expect(checkbox('beach').checked).toBe(true);
        expect(checkbox('Milo').checked).toBe(false);
    });

    it('adds a clicked photo to the selection with Shift, as a run from the last one clicked', async () => {
        await editor();

        await option('felix').click();
        await option('sand').click({ modifiers: ['Shift'] });

        await expect.element(page.getByText('3 selected. Select')).toBeVisible();
        await expect.element(option('milo')).toHaveAttribute('aria-selected', 'true');
    });

    it('gives the selected photos the tags as typed, whatever spelling the gallery uses', async () => {
        const server = await editor();
        server.patch(TAGS_ROUTE, jsonResponse({ changed: ['sand'] }));

        await option('sand').click();
        await field.fill('cape cod; sunset');
        await add.click();

        await expect.element(status).toHaveTextContent('Added cape cod, sunset to 1 item');
        await expect.element(tagCount('sand')).toHaveTextContent('2');
        await expect.element(field).toHaveValue('');
        expect(changes(server)).toStrictEqual([
            { media: ['sand'], tag: 'cape cod', action: 'add' },
            { media: ['sand'], tag: 'sunset', action: 'add' },
        ]);
    });

    it('suggests tags as one is typed, and completes the field with the one clicked', async () => {
        await editor();
        await option('sand').click();

        await field.fill('beach; ca');
        await page.getByRole('button', { name: 'Cape Cod' }).click();

        await expect.element(field).toHaveValue('beach; Cape Cod; ');
        await expect.element(page.getByRole('button', { name: 'camping' })).not.toBeInTheDocument();
    });

    it('takes a tag every selected photo has when its checkbox is cleared, and offers to undo it', async () => {
        const server = await editor();
        server.patch(TAGS_ROUTE, jsonResponse({ changed: ['felix', 'milo'] }));
        await option('felix').click();
        await option('milo').click({ modifiers: ['Shift'] });

        await page.getByRole('checkbox', { name: 'beach' }).click();

        await expect.element(status).toHaveTextContent('Removed beach from 2 items');
        await expect.element(page.getByRole('checkbox', { name: 'beach' })).not.toBeInTheDocument();

        await page.getByRole('button', { name: 'Undo' }).click();

        await expect.element(page.getByRole('checkbox', { name: 'beach' })).toBeChecked();
        await expect.element(page.getByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
        expect(changes(server).at(-1)).toStrictEqual({ media: ['felix', 'milo'], tag: 'beach', action: 'add' });
    });

    it('selects the untagged photos, and the photos with or without a tag', async () => {
        await editor();

        await page.getByRole('button', { name: 'Untagged' }).click();

        await expect.element(option('sand')).toHaveAttribute('aria-selected', 'true');
        await expect.element(page.getByText('1 selected. Select')).toBeVisible();

        await page.getByRole('button', { name: 'Select by Felix' }).click();
        await page.getByRole('button', { name: 'Select 2 photos without Felix' }).click();

        await expect.element(page.getByText('2 selected. Select')).toBeVisible();
        await expect.element(option('felix')).toHaveAttribute('aria-selected', 'false');
        // The selection it asked for has answered the menu
        await expect
            .element(page.getByRole('button', { name: 'Select 2 photos without Felix' }))
            .not.toBeInTheDocument();
    });

    it('counts the photos with and without a tag in its menu, and offers none to select when every photo has it', async () => {
        const server = await editor();
        server.patch(TAGS_ROUTE, jsonResponse({ changed: ['sand'] }));

        await page.getByRole('button', { name: 'Select by beach' }).click();

        await expect.element(page.getByRole('button', { name: 'Select 2 photos with beach' })).toBeEnabled();
        await expect.element(page.getByRole('button', { name: 'Select 1 photo without beach' })).toBeEnabled();

        await page.getByRole('button', { name: 'Select 1 photo without beach' }).click();
        await page.getByRole('checkbox', { name: 'beach' }).click();
        await page.getByRole('button', { name: 'Select by beach' }).click();

        await expect.element(page.getByRole('button', { name: 'Select 0 photos without beach' })).toBeDisabled();
    });

    it('closes an open tag menu with Escape, keeping the selection', async () => {
        await editor();
        await option('felix').click();
        await page.getByRole('button', { name: 'Select by beach' }).click();

        await userEvent.keyboard('{Escape}');

        await expect.element(page.getByRole('button', { name: 'Select 2 photos with beach' })).not.toBeInTheDocument();
        await expect.element(page.getByText('1 selected. Select')).toBeVisible();
    });

    it('selects every photo with Command-A, undoes with Command-Z from the checkbox just clicked and clears with Escape', async () => {
        const server = await editor();
        server.patch(TAGS_ROUTE, jsonResponse({ changed: ['sand'] }));

        await userEvent.keyboard('{Meta>}a{/Meta}');

        await expect.element(page.getByText('3 selected. Select')).toBeVisible();

        await page.getByRole('checkbox', { name: 'beach' }).click();

        await expect.element(tagCount('sand')).toHaveTextContent('1');

        await userEvent.keyboard('{Meta>}z{/Meta}');

        await expect.element(tagCount('sand')).toHaveTextContent('0');

        await userEvent.keyboard('{Escape}');

        await expect.element(page.getByText('Nothing selected. Click or drag across items, or select')).toBeVisible();
    });

    it('waits for a change still saving before going back to the album, and says it is saving', async () => {
        const server = await editor();
        const save = Promise.withResolvers<Response>();
        server.patch(TAGS_ROUTE, async () => save.promise);
        // Left unanswered by a failure, the save would hold the store every test shares
        onTestFinished(() => {
            save.resolve(jsonResponse({ changed: [] }));
        });
        await option('sand').click();
        await field.fill('beach');
        await add.click();

        await page.getByRole('link', { name: 'Back to the album' }).click();

        await expect.element(status).toHaveTextContent('🔄 saving...');
        expect(goto).not.toHaveBeenCalled();

        save.resolve(jsonResponse({ changed: ['sand'] }));

        await vi.waitFor(() => {
            expect(goto).toHaveBeenCalledWith(ALBUM_PATH);
        });
    });

    it('opens and closes the tag sheet on a phone, where the back arrow is hidden while it is open', async () => {
        await page.viewport(375, 812);
        await editor();
        const back = page.getByRole('link', { name: 'Back to the album' });

        await page.getByRole('button', { name: 'Tags', exact: true }).click();

        await expect.element(field).toBeVisible();
        expect(back.elements()).toHaveLength(0);

        await page.getByRole('button', { name: 'Close Tags' }).click();

        await expect.element(back).toBeVisible();
    });
});
