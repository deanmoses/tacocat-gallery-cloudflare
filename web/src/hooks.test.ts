import { describe, expect, it, vi } from 'vitest';
import { reroute } from './hooks';
import { onShareHost } from '#lib/test-support/shareHost.ts';
import { jsonResponse, notFound, serverError } from '#lib/test-support/http.ts';

/** What the router is told no route matches; any path that is not the album's or a photo's will do. */
const NO_ROUTE = '/no-such-page';

type Fetch = typeof globalThis.fetch;

/** A server that knows the albums given, by share ID, and counts what it is asked. */
function server(albums: Record<string, string>): ReturnType<typeof vi.fn<Fetch>> {
    return vi.fn<Fetch>(async (input) => {
        const id = typeof input === 'string' ? input.replace('/api/share/', '') : '';
        const path = albums[id];
        return path === undefined ? notFound() : jsonResponse({ path });
    });
}

async function routed(pathname: string, fetch: Fetch): Promise<string | undefined> {
    return (await reroute({ url: new URL(pathname, 'https://album.example'), fetch })) ?? undefined;
}

// The hook remembers each ID for as long as the page lives, so every test asks about an ID of its own.
describe(reroute, () => {
    it.each(['/', '/2001/12-31', '/2001/12-31/felix', '/0123abcd', '/search'])(
        'leaves %s as it is on the gallery, asking nothing',
        async (pathname) => {
            const fetch = server({ '0123abcd': '/2001/12-31/' });

            await expect(routed(pathname, fetch)).resolves.toBeUndefined();
            expect(fetch).not.toHaveBeenCalled();
        },
    );

    it.each([
        { what: 'a share URL', pathname: '/aaaa0001', expected: '/2001/12-31' },
        { what: 'a share URL with a slash after it', pathname: '/aaaa0001/', expected: '/2001/12-31' },
        { what: 'a share photo URL', pathname: '/aaaa0001/felix', expected: '/2001/12-31/felix' },
    ])('answers $what as the gallery path it shows', async ({ pathname, expected }) => {
        onShareHost();
        const fetch = server({ aaaa0001: '/2001/12-31/' });

        await expect(routed(pathname, fetch)).resolves.toBe(expected);
    });

    it.each([
        { what: 'the root', pathname: '/' },
        { what: 'an ID no album has', pathname: '/aaaa0002' },
        { what: 'a photo under an ID no album has', pathname: '/aaaa0002/felix' },
        { what: 'a year', pathname: '/2001' },
        { what: 'a gallery path', pathname: '/2001/12-31' },
        { what: 'a photo’s gallery path', pathname: '/2001/12-31/felix' },
        { what: 'search', pathname: '/search' },
        { what: 'login', pathname: '/login' },
        { what: 'a share photo’s crop page', pathname: '/aaaa0003/felix/crop' },
    ])('answers $what as no route on a share host', async ({ pathname }) => {
        onShareHost();
        const fetch = server({ aaaa0003: '/2001/12-31/' });

        await expect(routed(pathname, fetch)).resolves.toBe(NO_ROUTE);
    });

    it('asks only about a path that starts with an ID', async () => {
        onShareHost();
        const fetch = server({});

        await Promise.all(
            ['/', '/2001', '/2001/12-31', '/search', '/aaaa0004/felix/crop'].map(async (pathname) =>
                routed(pathname, fetch),
            ),
        );

        expect(fetch).not.toHaveBeenCalled();
    });

    it('asks once per ID, however many of its URLs are routed', async () => {
        onShareHost();
        const fetch = server({ aaaa0005: '/2001/12-31/' });

        await Promise.all(['/aaaa0005', '/aaaa0005/a', '/aaaa0005/b'].map(async (pathname) => routed(pathname, fetch)));
        await routed('/aaaa0005/c', fetch);

        expect(fetch.mock.calls.map(([url]) => url)).toStrictEqual(['/api/share/aaaa0005']);
    });

    it('answers no route when the lookup fails, and asks again the next time', async () => {
        onShareHost();
        vi.spyOn(console, 'error').mockReturnValue(undefined);
        const fetch = vi
            .fn<Fetch>()
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockResolvedValueOnce(serverError())
            .mockResolvedValue(jsonResponse({ path: '/2001/12-31/' }));

        const answers = [];
        for (let attempt = 0; attempt < 3; attempt++) {
            answers.push(await routed('/aaaa0006', fetch));
        }

        expect(answers).toStrictEqual([NO_ROUTE, NO_ROUTE, '/2001/12-31']);
    });

    it('answers no route for an ID the server says names something that is no day album', async () => {
        onShareHost();
        const fetch = server({ aaaa0007: '/2001/' });

        await expect(routed('/aaaa0007', fetch)).resolves.toBe(NO_ROUTE);
    });
});
