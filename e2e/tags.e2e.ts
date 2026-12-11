import { expect } from '@playwright/test';
import { readTags } from './api.ts';
import { E2E_ORIGIN } from './gallery.ts';
import { revealAdminControls, seedDay, adminTest as test } from './support.ts';

test.describe('an admin tagging an album', () => {
    test('selects photos, tags them, undoes a change and goes back to the album', async ({ page, year }) => {
        // Titled with no word a search journey looks for, since these photos are in the gallery while it searches.
        const dayPath = await seedDay(year, '03-05', { dig: 'Digging', milo: 'Milo', sand: 'Sandcastle' });
        const status = page.getByRole('status');

        await test.step('the album offers Tags, which opens the editor', async () => {
            await page.goto(dayPath);
            await revealAdminControls(page);
            await page.getByRole('button', { name: 'Tags' }).click();

            await expect(page).toHaveURL(`/${year}/03-05/edit-tags`);
            await expect(page.getByText('Nothing selected.')).toBeVisible();
            await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
        });

        await test.step('a clicked photo is selected, and takes the tags typed for it', async () => {
            await page.getByRole('option', { name: 'Digging' }).click();
            await page.getByLabel('Add tags to selected').fill('beach; Cape Cod');
            await page.getByRole('button', { name: 'Add', exact: true }).click();

            await expect(page.getByText('1 selected.')).toBeVisible();
            await expect(status).toHaveText('Added beach, Cape Cod to 1 item');
            await expect(page.getByRole('checkbox', { name: 'beach' })).toBeChecked();
            await expect(readTags(E2E_ORIGIN, dayPath)).resolves.toStrictEqual({
                dig: ['Cape Cod', 'beach'],
                milo: [],
                sand: [],
            });
        });

        await test.step('a tag some of the selection has is given to the rest by its checkbox', async () => {
            await page.getByRole('button', { name: 'All', exact: true }).click();
            await page.getByRole('checkbox', { name: 'beach' }).check();

            await expect(status).toHaveText('Added beach to 3 items');
            await expect(readTags(E2E_ORIGIN, dayPath)).resolves.toMatchObject({ milo: ['beach'], sand: ['beach'] });
        });

        await test.step('undo takes it back from the photos it changed, and leaves the one that had it', async () => {
            await page.getByRole('button', { name: 'Undo' }).click();

            await expect(status).toHaveText('Added beach, Cape Cod to 1 item');
            await expect(readTags(E2E_ORIGIN, dayPath)).resolves.toStrictEqual({
                dig: ['Cape Cod', 'beach'],
                milo: [],
                sand: [],
            });
        });

        await test.step('a tag can select the photos that lack it', async () => {
            await page.getByRole('button', { name: 'Select by beach' }).click();
            await page.getByRole('button', { name: 'Select 2 photos without beach' }).click();

            await expect(page.getByText('2 selected.')).toBeVisible();
            await expect(page.getByRole('option', { name: 'Digging' })).toHaveAttribute('aria-selected', 'false');
        });

        await test.step('the back arrow returns to the album', async () => {
            await page.getByRole('link', { name: 'Back to the album' }).click();

            await expect(page).toHaveURL(`/${year}/03-05`);
        });
    });

    test('is not found for a guest', async ({ browser, year }) => {
        const dayPath = await seedDay(year, '03-06', { dig: 'Digging' });
        const guest = await browser.newPage();

        await guest.goto(`${dayPath}edit-tags`);

        await expect(guest.getByText('Page not found')).toBeVisible();
        await guest.close();
    });
});
