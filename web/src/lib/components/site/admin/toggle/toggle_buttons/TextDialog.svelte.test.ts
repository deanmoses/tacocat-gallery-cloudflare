import { describe, expect, it, vi } from 'vitest';
import { render } from '#lib/test-support/render.svelte.ts';
import TextDialog from './TextDialog.svelte';

describe(TextDialog, () => {
    it('asks password managers and autofill to leave its field alone', () => {
        render(TextDialog, {
            title: 'New Year!',
            initialValue: '2026',
            sanitizor: (name: string) => name,
            validator: vi.fn<(name: string) => Promise<string | undefined>>().mockResolvedValue(undefined),
            onNewValue: vi.fn<(name: string) => void>(),
        });
        const field = document.querySelector('input');

        expect(field?.hasAttribute('data-1p-ignore')).toBe(true);
        expect(field?.getAttribute('autocomplete')).toBe('off');
    });
});
