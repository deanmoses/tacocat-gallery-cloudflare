import { describe, expect, it } from 'vitest';

describe('the compatibility flags in wrangler.jsonc', () => {
    // A compatibility date past 2026-10-01 turns this on, and then the transcoder's pending container.monitor() holds
    // its Durable Object in memory for up to 15 minutes, which is how long the platform waits to stop an instance the
    // Container class's own alarm has not.
    it('let the transcoder leave memory while it waits on its container', () => {
        expect(Cloudflare.compatibilityFlags).toMatchObject({ durable_object_io_tasks_prevent_eviction: false });
    });
});
