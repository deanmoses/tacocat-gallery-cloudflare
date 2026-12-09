import { onTestFinished } from 'vitest';
import { shareHost } from '#lib/utils/shareLinks.ts';

/** Puts the test on a share host, where one album is shown and nothing else of the gallery, until it finishes. */
export function onShareHost(): void {
    shareHost.isolated = true;
    onTestFinished(() => {
        shareHost.isolated = false;
    });
}
