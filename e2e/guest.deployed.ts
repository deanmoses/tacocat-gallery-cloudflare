import { type APIRequestContext, type Page, expect, test } from '@playwright/test';
import { type AlbumGalleryItem, type MediaRecord, parseAlbum } from '@tacocat-gallery/shared';

// A name in hundreds of captions, so the search has results on any copy of the gallery.
const SEARCH_TERMS = 'felix';
// Videos are rare: most days hold only photos.
const DAYS_TO_LOOK_THROUGH = 60;
const LOAD_TIMEOUT = 30_000;
// What a page's own fetch sends. The firewall refuses a request that names Chrome and has no Sec-Fetch-Mode, which is
// how these would arrive otherwise.
const AS_FETCH = { headers: { 'sec-fetch-mode': 'cors' } };

/** What the site holds, read through its own API, so the check names no album that a later edit could remove. */
interface Destinations {
    year: string;
    day: string;
    photo: MediaRecord;
    video: MediaRecord;
}

async function readAlbum(request: APIRequestContext, path: string): Promise<AlbumGalleryItem> {
    const response = await request.get(`/api/album${path}`, AS_FETCH);
    if (!response.ok()) {
        throw new Error(`GET /api/album${path} answered ${response.status()}`);
    }
    return parseAlbum(await response.json());
}

/** The short commit id the site's Worker was built from. */
async function releasedTag(request: APIRequestContext): Promise<string> {
    const response = await request.get('/api/health', AS_FETCH);
    const health: unknown = await response.json();
    if (typeof health !== 'object' || health === null || !('tag' in health) || typeof health.tag !== 'string') {
        throw new Error(`GET /api/health answered ${response.status()} with no tag`);
    }
    return health.tag;
}

/** The newest day with a photo and the newest video, looking back from the newest year. */
async function findDestinations(request: APIRequestContext): Promise<Destinations> {
    const years = (await readAlbum(request, '/')).children ?? [];
    let day: string | undefined;
    let photo: MediaRecord | undefined;
    let video: MediaRecord | undefined;
    let looked = 0;
    for (const year of years.toReversed()) {
        const days = (await readAlbum(request, year.path)).children ?? [];
        for (const candidate of days.toReversed()) {
            if (looked === DAYS_TO_LOOK_THROUGH) break;
            looked += 1;
            const media = ((await readAlbum(request, candidate.path)).children ?? []).filter(
                (child) => child.itemType === 'media',
            );
            const firstPhoto = media.find((child) => child.mediaType === 'image');
            if (photo === undefined && firstPhoto !== undefined) {
                photo = firstPhoto;
                day = candidate.path;
            }
            video ??= media.find((child) => child.mediaType === 'video');
            if (day !== undefined && photo !== undefined && video !== undefined) {
                return { year: day.slice(0, day.indexOf('/', 1)), day: day.slice(0, -1), photo, video };
            }
        }
    }
    throw new Error(`no day with a photo, or no video, in the newest ${looked} days`);
}

/**
 * Passes once every image the page has asked for has arrived. An image still on its way counts as not there yet, since
 * one that fails after the check has moved on to the next page is never seen to fail.
 */
async function expectImagesLoaded(page: Page): Promise<void> {
    await expect
        .poll(
            async () =>
                page.evaluate(() => {
                    // A lazy image below the screen has not been asked for, and never will be until someone scrolls.
                    const asked = [...document.images].filter(
                        (image) =>
                            image.src !== '' &&
                            (image.loading !== 'lazy' || image.getBoundingClientRect().top < window.innerHeight),
                    );
                    return {
                        shown: asked.some((image) => image.naturalWidth > 0),
                        waiting: asked.filter((image) => !image.complete).length,
                        broken: asked
                            .filter((image) => image.complete && image.naturalWidth === 0)
                            .map((image) => image.src),
                    };
                }),
            { timeout: LOAD_TIMEOUT },
        )
        .toStrictEqual({ shown: true, waiting: 0, broken: [] });
}

test.describe('a guest on the deployed site', () => {
    test('sees albums, a photo, a playing video and search results, and can change nothing', async ({
        baseURL,
        page,
        request,
    }) => {
        // Chrome reports a failed image, script or API call here too, so this catches what no step looks at.
        const errors: string[] = [];
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(`${message.text()} (${message.location().url})`);
        });
        page.on('pageerror', (error) => {
            errors.push(String(error));
        });

        expect(baseURL, 'SITE_ORIGIN names the site to check, such as https://staging-pix.tacocat.com').toBeDefined();
        // Staging runs whichever branch was released last, so a check of one commit says which it expects.
        const tag = await releasedTag(request);
        expect(tag).toBe(process.env['SITE_TAG'] ?? tag);

        const { year, day, photo, video } = await findDestinations(request);

        await test.step('the home page lists the years', async () => {
            await page.goto('/');

            await expect(page).toHaveTitle('The Moses Family');
            await expect(page.getByRole('link', { name: year.slice(1), exact: true })).toBeVisible();
            await expectImagesLoaded(page);
        });

        await test.step('a year shows its days', async () => {
            await page.goto(year);

            await expectImagesLoaded(page);
        });

        await test.step('a day shows its thumbnails', async () => {
            await page.goto(day);

            await expectImagesLoaded(page);
        });

        await test.step('a photo opens', async () => {
            await page.goto(photo.path);

            await expect(page.getByRole('region', { name: 'Media' }).getByRole('img')).toBeVisible();
            await expectImagesLoaded(page);
        });

        await test.step('a video plays', async () => {
            await page.goto(video.path);
            await page.getByRole('button', { name: /^Play video/v }).click();

            await expect
                .poll(
                    async () =>
                        page.evaluate(() => {
                            const player = document.querySelector('video');
                            return player !== null && !player.paused && player.currentTime > 0;
                        }),
                    { timeout: LOAD_TIMEOUT },
                )
                .toBe(true);
        });

        await test.step('a search finds photos', async () => {
            await page.goto(`/search/${SEARCH_TERMS}`);

            await expectImagesLoaded(page);
        });

        await test.step('a write is refused', async () => {
            const response = await request.put('/api/album/1900/', { ...AS_FETCH, data: {} });

            expect(response.status()).toBe(401);
        });

        expect(errors).toStrictEqual([]);
    });
});
