import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import HtmlEditor from './HtmlEditor.svelte';

describe(HtmlEditor, () => {
    it('makes one editor, holding the content it was given', async () => {
        render(HtmlEditor, { htmlContent: '<p>At the beach</p>' });

        await expect.element(page.getByText('At the beach')).toBeVisible();
        expect(document.querySelectorAll('.ql-editor')).toHaveLength(1);
    });

    it('shows the next content in the same editor', async () => {
        const { rerender } = render(HtmlEditor, { htmlContent: '<p>At the beach</p>' });

        rerender({ htmlContent: '<p>In the dunes</p>' });

        await expect.element(page.getByText('In the dunes')).toBeVisible();
        expect(document.querySelectorAll('.ql-editor')).toHaveLength(1);
    });
});
