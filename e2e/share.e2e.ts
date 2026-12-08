import { type Page, expect, test as guestTest } from '@playwright/test';
import { parseShareLink } from '@tacocat-gallery/shared';
import { E2E_ORIGIN, E2E_PORT, READER_PHOTOS } from './gallery.ts';
import { mediaImage, revealAdminControls, adminTest as test } from './support.ts';

/** The share host beside the e2e site, which the browser resolves to the same Worker. */
const SHARE_ORIGIN = `http://album.localhost:${E2E_PORT}`;
const DAY_TITLE = 'June 15, 2001';
const CAKE_DETAIL = `/i${READER_PHOTOS.cake.path}/${READER_PHOTOS.cake.versionId}?size=1024`;
/** The headers every response from the site carries, which say who may index, keep or train on it. */
const SITE_HEADERS = [
    'x-robots-tag',
    'tdm-reservation',
    'strict-transport-security',
    'x-content-type-options',
    'referrer-policy',
    'x-frame-options',
    'permissions-policy',
];

/** Where every link on the page leads. */
async function linkTargets(page: Page): Promise<(string | null)[]> {
    return page.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

/** What the page's own host answers for `path`: the site's headers and the body. Asked from the page, since only the browser resolves the share host. */
async function answered(page: Page, path: string): Promise<{ headers: Record<string, string | null>; body: string }> {
    return page.evaluate(
        async ({ url, names }) => {
            const response = await fetch(url);
            return {
                headers: Object.fromEntries(names.map((name) => [name, response.headers.get(name)])),
                body: await response.text(),
            };
        },
        { url: path, names: SITE_HEADERS },
    );
}

test.describe('an album shared by its link', () => {
    test('shows the reader the album and its photos, and no way to the rest of the gallery', async ({
        page,
        context,
        browser,
    }) => {
        let link = '';
        const reader = await (await browser.newContext()).newPage();
        const requested: string[] = [];
        reader.on('request', (request) => {
            requested.push(new URL(request.url()).pathname);
        });

        await test.step('an admin copies the album’s share link from the admin controls', async () => {
            await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: E2E_ORIGIN });
            await page.goto('/2001/06-15');
            await revealAdminControls(page);
            const minted = page.waitForResponse((response) =>
                new URL(response.url()).pathname.startsWith('/api/share/'),
            );
            await page.getByRole('button', { name: 'Link', exact: true }).click();

            await expect(page.getByText('Share link copied')).toBeVisible();

            const { shareId } = parseShareLink(await (await minted).json());
            link = `${SHARE_ORIGIN}/${shareId}`;

            // Read as a string of script, since the lint takes a `navigator` written here for Node's.
            await expect.poll(async () => page.evaluate('navigator.clipboard.readText()')).toBe(link);
        });

        await test.step('the link opens the album, in its year’s colours, without asking for its year', async () => {
            await reader.goto(link);

            await expect(reader).toHaveTitle(DAY_TITLE);
            await expect(reader).toHaveURL(link);
            await expect(reader.getByRole('heading', { name: DAY_TITLE })).toBeVisible();
            await expect(reader.getByRole('link', { name: 'Felix', exact: true })).toBeVisible();

            const year = await reader.evaluate(
                () => document.querySelector<HTMLElement>('[data-year]')?.dataset['year'],
            );

            expect(year).toBe('2001');
            expect(requested).toContain('/api/album/2001/06-15/');
            expect(requested).not.toContain('/api/album/2001/');
        });

        await test.step('the album links to its photos and nothing else', async () => {
            const { pathname } = new URL(link);

            expect(new Set(await linkTargets(reader))).toStrictEqual(
                new Set([`${pathname}/cake`, `${pathname}/felix`]),
            );
        });

        await test.step('the page and its images tell crawlers what the gallery’s tell them', async () => {
            const robots = await reader.evaluate(() =>
                document.querySelector('meta[name="robots"]')?.getAttribute('content'),
            );

            expect(robots).toBe('noindex');

            for (const [sharePath, galleryPath] of [
                [new URL(link).pathname, '/2001/06-15'],
                [CAKE_DETAIL, CAKE_DETAIL],
                ['/robots.txt', '/robots.txt'],
            ] as const) {
                const shared = await answered(reader, sharePath);

                expect(shared.headers).toMatchObject({ 'tdm-reservation': '1' });
                expect(shared, sharePath).toStrictEqual(await answered(page, galleryPath));
            }
        });

        await test.step('a photo opens under the share link, as the image the gallery shows', async () => {
            await reader.getByRole('link', { name: 'Cake', exact: true }).click();

            await expect(reader).toHaveURL(`${link}/cake`);
            await expect(reader).toHaveTitle('Cake');
            await expect(mediaImage(reader)).toHaveAttribute('src', CAKE_DETAIL);
        });

        await test.step('next and the arrow keys move between the album’s photos, and up returns to it', async () => {
            await reader.getByRole('link', { name: 'Next', exact: true }).click();

            await expect(reader).toHaveURL(`${link}/felix`);

            await reader.keyboard.press('ArrowLeft');

            await expect(reader).toHaveURL(`${link}/cake`);

            await reader.getByRole('link', { name: DAY_TITLE, exact: true }).click();

            await expect(reader).toHaveURL(link);
        });

        await test.step('a photo’s share link opens on its own', async () => {
            await reader.goto(`${link}/felix`);

            await expect(reader).toHaveTitle('Felix');
            await expect(reader.getByRole('link', { name: DAY_TITLE, exact: true })).toHaveAttribute(
                'href',
                new URL(link).pathname,
            );
        });

        await reader.context().close();
    });
});

guestTest.describe('the share host', () => {
    for (const { what, path } of [
        { what: 'its root', path: '/' },
        { what: 'an ID no album has', path: '/zzzzzzzz' },
        { what: 'a photo under an ID no album has', path: '/zzzzzzzz/cake' },
        { what: 'a year’s gallery path', path: '/2001' },
        { what: 'an album’s gallery path', path: '/2001/06-15' },
        { what: 'a photo’s gallery path', path: '/2001/06-15/cake' },
        { what: 'search', path: '/search' },
        { what: 'login', path: '/login' },
    ]) {
        guestTest(`has nothing at ${what}, and no link from there`, async ({ page }) => {
            await page.goto(`${SHARE_ORIGIN}${path}`);

            await expect(page.getByText('Page not found')).toBeVisible();
            await expect(page.getByRole('link')).toHaveCount(0);
        });
    }
});
