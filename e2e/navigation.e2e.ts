import { type Page, expect, test } from '@playwright/test';
import {
    bytesFetched,
    fetchStarted,
    fetchedStylesheets,
    loadEventStart,
    mediaImage,
    preloadedImages,
} from './support.ts';
import { READER_PHOTOS } from './gallery.ts';

const DAY_TITLE = 'June 15, 2001';
// The Worker's URL for each photo at the size the media page shows it: the landscape one by width, the portrait by height.
const CAKE_DETAIL = `/i${READER_PHOTOS.cake.path}/${READER_PHOTOS.cake.versionId}?size=1024`;
const FELIX_DETAIL = `/i${READER_PHOTOS.felix.path}/${READER_PHOTOS.felix.versionId}?size=x1024`;

test.describe('the site', () => {
    test('asks search engines to stay out', async ({ page }) => {
        await page.goto('/');

        const robots = await page.evaluate(() =>
            document.querySelector('meta[name="robots"]')?.getAttribute('content'),
        );

        expect(robots).toBe('noindex');
    });

    test('links from the root down to a day', async ({ page }) => {
        await test.step('the root album lists its years', async () => {
            await page.goto('/');

            await expect(page).toHaveTitle('The Moses Family');

            await page.getByRole('link', { name: '2001', exact: true }).click();

            await expect(page).toHaveURL('/2001');
        });

        await test.step('a year lists its days by date, with their captions', async () => {
            await expect(page.getByText('Felix turns one')).toBeVisible();

            await page.getByRole('link', { name: 'Jun 15', exact: true }).click();

            await expect(page).toHaveURL('/2001/06-15');
            await expect(page).toHaveTitle(DAY_TITLE);
        });
    });
});

/** What the reader of the weekly email does: opens the day it links to, then clicks through its photos. */
test.describe('a reader arriving at a day album', () => {
    test('clicks through its photos, each already requested before the click', async ({ page }) => {
        await test.step('the day links along to the newer day', async () => {
            await page.goto('/2001/06-15');

            await expect(page).toHaveTitle(DAY_TITLE);
            await expect(page.getByRole('link', { name: 'Jul 4', exact: true })).toHaveAttribute('href', '/2001/07-04');
        });

        await test.step("the media page's code is fetched before any photo is clicked", async () => {
            // The pointer has not moved, so no hover has started it.
            await expect
                .poll(async () => fetchedStylesheets(page))
                .toContainEqual(expect.stringMatching(/^MediaDetail\./v));
        });

        await test.step('the first photo is fetched before any is clicked, once the page has loaded', async () => {
            await expect.poll(async () => fetchStarted(page, CAKE_DETAIL)).toBeGreaterThan(await loadEventStart(page));
        });

        await test.step('a photo opens from its thumbnail', async () => {
            await page.getByRole('link', { name: 'Cake', exact: true }).click();

            await expect(page).toHaveURL('/2001/06-15/cake');
        });

        await test.step('the photo is the one fetched ahead, and the next one is being fetched ahead', async () => {
            await expect(mediaImage(page)).toHaveAttribute('src', CAKE_DETAIL);
            await expect
                .poll(async () =>
                    mediaImage(page).evaluate(
                        (img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0,
                    ),
                )
                .toBe(true);
            // The album page's fetch is the only one that moved bytes; the media page's was answered from it.
            expect((await bytesFetched(page, CAKE_DETAIL)).filter((bytes) => bytes > 0)).toHaveLength(1);
            await expect.poll(async () => preloadedImages(page)).toContain(FELIX_DETAIL);
        });

        await test.step('next shows the following photo, the last of the day', async () => {
            await page.getByRole('link', { name: 'Next', exact: true }).click();

            await expect(page).toHaveURL('/2001/06-15/felix');
            await expect(page).toHaveTitle('Felix');
            await expect(mediaImage(page)).toHaveAttribute('src', FELIX_DETAIL);
            await expect(page.getByRole('link', { name: 'Next', exact: true })).toHaveAttribute(
                'aria-disabled',
                'true',
            );
        });

        await test.step('up returns to the day', async () => {
            await page.getByRole('link', { name: DAY_TITLE, exact: true }).click();

            await expect(page).toHaveURL('/2001/06-15');
        });
    });
});

/** Someone with a tab open from before a release, whose old build's files the release deleted. */
test.describe('a tab open across a release', () => {
    /** Marks the page's document, so a later check can tell a navigation inside the app from a full load. */
    async function markDocument(page: Page): Promise<void> {
        await page.evaluate(() => {
            document.documentElement.dataset['marked'] = '';
        });
    }

    async function documentIsMarked(page: Page): Promise<boolean> {
        return page.evaluate(() => document.documentElement.dataset['marked'] !== undefined);
    }

    test('loads its next page whole, in the new build, once it has seen the release', async ({ page }) => {
        await page.goto('/2001');
        await expect(page.getByRole('link', { name: 'Jun 15', exact: true })).toBeVisible();
        await markDocument(page);

        await test.step('a release out, seen as the tab regains focus', async () => {
            await page.route('**/_app/version.json', async (route) =>
                route.fulfill({ json: { version: 'a-later-release' } }),
            );
            const checked = page.waitForResponse('**/_app/version.json');
            await page.evaluate(() => globalThis.dispatchEvent(new Event('focus')));
            await checked;
        });

        const loaded = page.waitForEvent('load', { timeout: 5000 });
        await page.getByRole('link', { name: 'Jun 15', exact: true }).click();
        await loaded;

        await expect(page).toHaveTitle(DAY_TITLE);
        expect(await documentIsMarked(page)).toBe(false);
    });

    test('navigates inside the app while no release has come out', async ({ page }) => {
        await page.goto('/2001');
        await expect(page.getByRole('link', { name: 'Jun 15', exact: true })).toBeVisible();
        await markDocument(page);
        const checked = page.waitForResponse('**/_app/version.json');
        await page.evaluate(() => globalThis.dispatchEvent(new Event('focus')));
        await checked;

        await page.getByRole('link', { name: 'Jun 15', exact: true }).click();

        await expect(page).toHaveTitle(DAY_TITLE);
        expect(await documentIsMarked(page)).toBe(true);
    });
});
