import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import TagGrid from './TagGrid.svelte';
import toAlbum from '#lib/models/impl/AlbumCreator.ts';
import '#lib/test-support/globalStyles.ts';
import { albumRecord, imageRecord, mediaPath } from '#lib/test-support/records.ts';
import { render } from '#lib/test-support/render.svelte.ts';

const NAMES = ['felix', 'milo', 'sand'];

interface Point {
    clientX: number;
    clientY: number;
}

/** The grid over three photos in a row, whose selection comes back to it as its owner's would */
function grid(chosen: string[] = []): void {
    const album = toAlbum(
        albumRecord({
            path: '/2001/12-31/',
            parentPath: '/2001/',
            itemName: '12-31',
            children: NAMES.map((itemName) =>
                imageRecord({ path: mediaPath(itemName), itemName, title: `Photo ${itemName}` }),
            ),
        }),
    );
    const rendered = render(TagGrid, {
        mediaItems: album.media.map((media, index) => ({ name: NAMES[index] ?? '', media })),
        selected: new Set(chosen),
        onselect: (next: Set<string>): void => {
            rendered.rerender({ selected: next });
        },
    });
}

function option(name: string): ReturnType<typeof page.getByRole> {
    return page.getByRole('option', { name: `Photo ${name}` });
}

const listbox = (): HTMLElement => page.getByRole('listbox').element() as HTMLElement;

function middleOf(name: string): Point {
    const bounds = option(name).element().getBoundingClientRect();
    return { clientX: bounds.left + bounds.width / 2, clientY: bounds.top + bounds.height / 2 };
}

/** What the mouse does, at the middle of a photo */
function mouse(type: 'pointerdown' | 'pointermove' | 'pointerup', name: string, keys: PointerEventInit = {}): void {
    listbox().dispatchEvent(
        new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            pointerType: 'mouse',
            button: 0,
            ...middleOf(name),
            ...keys,
        }),
    );
}

/** What one finger does, at a point; lifting it leaves no point */
function finger(type: 'touchstart' | 'touchmove' | 'touchend', at?: Point): void {
    const target = listbox();
    const touches = at ? [new Touch({ identifier: 1, target, ...at })] : [];
    target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches }));
}

/** The names of the photos shown as selected */
function selected(): string[] {
    return NAMES.filter((name) => option(name).element().getAttribute('aria-selected') === 'true');
}

describe(TagGrid, () => {
    it('selects the photos a dragged rectangle crosses, following the mouse out and back', async () => {
        grid();

        mouse('pointerdown', 'felix');
        mouse('pointermove', 'milo');
        await expect.poll(selected).toStrictEqual(['felix', 'milo']);

        mouse('pointermove', 'sand');
        await expect.poll(selected).toStrictEqual(['felix', 'milo', 'sand']);

        mouse('pointermove', 'milo');
        mouse('pointerup', 'milo');
        await expect.poll(selected).toStrictEqual(['felix', 'milo']);
    });

    it('adds a dragged rectangle to the selection with Command held', async () => {
        grid(['sand']);

        mouse('pointerdown', 'felix', { metaKey: true });
        mouse('pointermove', 'milo', { metaKey: true });
        mouse('pointerup', 'milo', { metaKey: true });

        await expect.poll(selected).toStrictEqual(['felix', 'milo', 'sand']);
    });

    it('selects a clicked photo alone, and a Command-clicked one as well', async () => {
        grid(['sand']);

        mouse('pointerdown', 'felix');
        mouse('pointerup', 'felix');
        await expect.poll(selected).toStrictEqual(['felix']);

        mouse('pointerdown', 'milo', { metaKey: true });
        mouse('pointerup', 'milo', { metaKey: true });
        await expect.poll(selected).toStrictEqual(['felix', 'milo']);
    });

    it('toggles a tapped photo', async () => {
        grid();

        finger('touchstart', middleOf('milo'));
        finger('touchend');
        await expect.poll(selected).toStrictEqual(['milo']);

        finger('touchstart', middleOf('milo'));
        finger('touchend');
        await expect.poll(selected).toStrictEqual([]);
    });

    it('selects a run of photos under a finger held and then dragged, and gives back what it drags back over', async () => {
        grid();

        finger('touchstart', middleOf('felix'));
        // Selected once the press has been held long enough
        await expect.poll(selected).toStrictEqual(['felix']);

        finger('touchmove', middleOf('sand'));
        await expect.poll(selected).toStrictEqual(['felix', 'milo', 'sand']);

        finger('touchmove', middleOf('milo'));
        finger('touchend');
        await expect.poll(selected).toStrictEqual(['felix', 'milo']);
    });

    it('deselects a run when the held finger starts on a selected photo', async () => {
        grid(NAMES);

        finger('touchstart', middleOf('felix'));
        await expect.poll(selected).toStrictEqual(['milo', 'sand']);

        finger('touchmove', middleOf('milo'));
        finger('touchend');
        await expect.poll(selected).toStrictEqual(['sand']);
    });

    it('leaves the selection alone when a finger swipes across the photos', async () => {
        grid(['sand']);
        const start = middleOf('felix');

        finger('touchstart', start);
        finger('touchmove', { clientX: start.clientX, clientY: start.clientY + 40 });
        finger('touchend');

        await expect.poll(selected).toStrictEqual(['sand']);
    });
});
