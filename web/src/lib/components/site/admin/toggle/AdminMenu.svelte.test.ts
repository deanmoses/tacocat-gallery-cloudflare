import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import AdminMenu from './AdminMenu.svelte';

const children = createRawSnippet(() => ({ render: () => '<button type="button">Edit</button>' }));
const edit = page.getByRole('button', { name: 'Edit' });
const opener = page.getByRole('button', { name: 'Admin menu', exact: true });
const closer = page.getByRole('button', { name: 'Close admin menu' });

describe('the admin menu', () => {
    it('keeps its buttons out of sight until its round button is clicked', async () => {
        render(AdminMenu, { children });

        await expect.element(edit).not.toBeInTheDocument();

        await opener.click();

        await expect.element(edit).toBeVisible();
        await expect.element(closer).toHaveAttribute('aria-expanded', 'true');
    });

    it.each([
        { name: 'one of its buttons is clicked', close: async (): Promise<void> => edit.click() },
        { name: 'its round button is clicked again', close: async (): Promise<void> => closer.click() },
        { name: 'Escape is pressed', close: async (): Promise<void> => userEvent.keyboard('{Escape}') },
        {
            name: 'the page outside it is clicked',
            close: async (): Promise<void> => userEvent.click(document.body, { position: { x: 5, y: 300 } }),
        },
    ])('puts its buttons away when $name', async ({ close }) => {
        render(AdminMenu, { children });
        await opener.click();

        await expect.element(edit).toBeVisible();

        await close();

        await expect.element(edit).not.toBeInTheDocument();
        await expect.element(opener).toHaveAttribute('aria-expanded', 'false');
    });
});
