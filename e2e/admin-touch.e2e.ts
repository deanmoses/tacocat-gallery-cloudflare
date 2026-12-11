import { type Locator, type Page, expect } from '@playwright/test';
import { readAlbum, setThumbnail } from './api.ts';
import { E2E_ORIGIN } from './gallery.ts';
import { seedDay, adminTest as test } from './support.ts';

// A phone: a touch screen has no pointer to hover with, which is what shows the admin's controls on a desktop.
test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

/** Taps the screen at the middle of `target`, whatever is on top there, as a finger would. */
async function tapWhere(page: Page, target: Locator): Promise<void> {
    const box = await target.boundingBox();
    if (box === null) throw new Error('nothing there to tap');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

/** How far down the screen the top of `target` is. */
async function topOf(target: Locator): Promise<number> {
    const box = await target.boundingBox();
    if (box === null) throw new Error('nothing there to measure');
    return box.y;
}

/** How far down the screen the bottom of `target` is. */
async function bottomOf(target: Locator): Promise<number> {
    const box = await target.boundingBox();
    if (box === null) throw new Error('nothing there to measure');
    return box.y + box.height;
}

test.describe('an admin on a phone', () => {
    test('opens the controls from a button that stays on screen, and edits under a bar that does too', async ({
        page,
        year,
    }) => {
        // More photos than a phone's screen holds, so the page scrolls. Titled with no word a search journey looks for.
        const dayPath = await seedDay(year, '03-07', {
            crab: 'Crab',
            dune: 'Dune',
            gull: 'Gull',
            kite: 'Kite',
            sand: 'Sandcastle',
            wave: 'Wave',
        });
        const opener = page.getByRole('button', { name: 'Admin menu', exact: true });
        const edit = page.getByRole('button', { name: 'Edit' });

        await test.step('the controls stay hidden until the menu button is tapped', async () => {
            await page.goto(dayPath);
            await expect(opener).toBeInViewport({ ratio: 1 });
            await expect(edit).toBeHidden();

            await opener.tap();
            await expect(edit).toBeVisible();
        });

        await test.step('a tap outside the list closes it, and does not open the photo beneath the tap', async () => {
            // The first photo, which the list, opening upward from the bottom corner, does not reach.
            await tapWhere(page, page.getByRole('link', { name: 'Crab' }));

            await expect(edit).toBeHidden();
            await expect(page).toHaveURL(`/${year}/03-07`);
        });

        await test.step('the button stays on screen as the album scrolls', async () => {
            await page.getByRole('link', { name: 'Wave' }).scrollIntoViewIfNeeded();
            await expect(page.getByRole('link', { name: 'Crab' })).not.toBeInViewport();
            await expect(opener).toBeInViewport({ ratio: 1 });
        });

        await test.step('Edit turns on edit mode, whose every control fits the width of the screen', async () => {
            await opener.tap();
            await edit.tap();

            await expect(page.getByRole('button', { name: 'Cancel' })).toBeInViewport({ ratio: 1 });
            await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
            await expect(page.getByRole('textbox', { name: 'Summary' })).toBeInViewport({ ratio: 1 });
            await expect(page.getByRole('checkbox')).toBeInViewport({ ratio: 1 });
            await expect(edit).toBeHidden();
        });

        await test.step('Save stays on screen at the end of a long album', async () => {
            await page.getByRole('link', { name: 'Wave' }).scrollIntoViewIfNeeded();

            await expect(page.getByRole('link', { name: 'Crab' })).not.toBeInViewport();
            await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
        });
    });

    test("picks an album's thumbnail by a star that shows without a hover", async ({ page, year }) => {
        const dayPath = await seedDay(year, '03-08', { first: 'First', second: 'Second' });
        await setThumbnail(E2E_ORIGIN, dayPath, `${dayPath}first`);
        // The one photo that is not the thumbnail carries the one star to tap.
        const star = page.getByRole('button', { name: 'Set as album thumbnail' });

        await page.goto(dayPath);
        await page.getByRole('button', { name: 'Admin menu', exact: true }).tap();
        await page.getByRole('button', { name: 'Edit' }).tap();

        await expect(star).toHaveCSS('opacity', '1');
        await star.tap();
        await expect
            .poll(async () => readAlbum(E2E_ORIGIN, dayPath))
            .toMatchObject({ thumbnail: { path: `${dayPath}second` } });
    });

    test('types a new year on the number pad, in a dialog the keyboard leaves uncovered', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Admin menu', exact: true }).tap();
        await page.getByRole('button', { name: 'New Year Album' }).tap();

        // The keyboard rises over the bottom half of the screen without shrinking the page
        const dialog = page.getByRole('dialog', { name: 'New Year!' });
        expect(await bottomOf(dialog)).toBeLessThan(await page.evaluate(() => window.innerHeight / 2));
        await expect(dialog.getByRole('textbox')).toHaveAttribute('inputmode', 'numeric');

        await page.getByRole('button', { name: 'Cancel' }).tap();
    });

    test('dates a new album in a dialog whose buttons sit side by side', async ({ page, year }) => {
        await page.goto(`/${year}`);
        await page.getByRole('button', { name: 'Admin menu', exact: true }).tap();
        await page.getByRole('button', { name: 'New Album' }).tap();

        // A focused select opens its picker over the dialog on a phone, so the dialog opens with nothing chosen
        await expect(page.getByRole('heading', { name: 'New Album' })).toBeFocused();
        await expect(page.getByLabel('Month')).not.toBeFocused();

        const cancel = page.getByRole('button', { name: 'Cancel' });
        const confirm = page.getByRole('button', { name: 'Confirm' });
        await expect(confirm).toBeInViewport({ ratio: 1 });
        expect(await topOf(confirm)).toBe(await topOf(cancel));

        await page.getByLabel('Month').selectOption('3');
        await page.getByLabel('Day').selectOption('9');
        await confirm.tap();
        await expect(page).toHaveURL(`/${year}/03-09`);
    });
});
