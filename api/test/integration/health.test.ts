import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { call, callForJson } from '../helpers';

interface Health {
    version: string;
    tag: string;
    migration: string | null;
}

describe('GET /api/health', () => {
    it('names the running version and the newest migration', async () => {
        const body = await callForJson<Health>('/api/health');

        expect(body.version).toBe(env.CF_VERSION_METADATA.id);
        expect(body.migration).toBe(env.TEST_MIGRATIONS.at(-1)?.name);
    });

    it('names the latest migration by name, not the one applied last', async () => {
        await env.DB.prepare("INSERT INTO d1_migrations (name) VALUES ('00000000000000_older_branch.sql')").run();

        const body = await callForJson<Health>('/api/health');

        expect(body.migration).toBe(env.TEST_MIGRATIONS.at(-1)?.name);
    });

    it.each(['ORIGINALS', 'DERIVED'] as const)(
        'fails when the %s bucket does not answer, saying nothing of why in the body and everything in the log',
        async (bucket) => {
            vi.spyOn(env[bucket], 'head').mockRejectedValue(new Error('bucket unreachable'));
            const logged = vi.spyOn(console, 'error').mockReturnValue();

            const response = await call('/api/health');

            expect(response.status).toBe(500);
            await expect(response.json()).resolves.toStrictEqual({ errorMessage: 'Server Error' });
            expect(logged).toHaveBeenCalledWith(
                expect.objectContaining({
                    event: 'server_exception',
                    error: 'Error: bucket unreachable',
                    stack: expect.stringContaining('bucket unreachable'),
                }),
            );
        },
    );

    // Whether a throw that is no Error reaches the app's error handler is up to Hono, and its version 4 let one escape
    // the Worker, with no log line of ours and no site headers on the answer.
    it('fails the same way when what a binding throws is no Error, logging what it was', async () => {
        vi.spyOn(env.ORIGINALS, 'head').mockRejectedValue('bucket unreachable');
        const logged = vi.spyOn(console, 'error').mockReturnValue();

        const response = await call('/api/health');

        expect(response.status).toBe(500);
        expect(response.headers.get('x-worker-colo')).not.toBeNull();
        await expect(response.json()).resolves.toStrictEqual({ errorMessage: 'Server Error' });
        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({ event: 'server_exception', cause: 'bucket unreachable' }),
        );
    });
});
