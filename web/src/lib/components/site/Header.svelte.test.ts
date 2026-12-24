import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/test-support/render.svelte.ts';
import { holdUntilContextMenu, pressDown } from '#lib/test-support/press.ts';
import { LONG_PRESS_MS } from '#lib/attachments/longPress.ts';
import Header from './Header.svelte';

const children = createRawSnippet(() => ({ render: () => '<span>2001</span>' }));
const title = (): HTMLElement => page.getByRole('heading', { name: '2001' }).element() as HTMLElement;

function pointer(type: string, { clientX = 0, clientY = 0 } = {}): void {
    title().dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY, pointerType: 'touch' }));
}

describe('holding the header title', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('calls onlongpress once it has been held long enough', () => {
        const onlongpress = vi.fn<() => void>();
        render(Header, { children, onlongpress });

        pressDown(title());
        vi.advanceTimersByTime(LONG_PRESS_MS - 1);

        expect(onlongpress).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);

        expect(onlongpress).toHaveBeenCalledExactlyOnceWith();
    });

    it.each([
        { name: 'let go', event: 'pointerup' },
        { name: 'taken over by a scroll', event: 'pointercancel' },
        { name: 'dragged off the title', event: 'pointerleave' },
    ])('does nothing for a press $name too soon', ({ event }) => {
        const onlongpress = vi.fn<() => void>();
        render(Header, { children, onlongpress });

        pressDown(title());
        pointer(event);
        vi.advanceTimersByTime(LONG_PRESS_MS);

        expect(onlongpress).not.toHaveBeenCalled();
    });

    it.each([
        { name: 'calls onlongpress for a press that wavers', moveTo: 10, calls: 1 },
        { name: 'does nothing for a press that moves away', moveTo: 11, calls: 0 },
    ])('$name', ({ moveTo, calls }) => {
        const onlongpress = vi.fn<() => void>();
        render(Header, { children, onlongpress });

        pressDown(title(), { clientX: 100, clientY: 20 });
        pointer('pointermove', { clientX: 100 + moveTo, clientY: 20 });
        vi.advanceTimersByTime(LONG_PRESS_MS);

        expect(onlongpress).toHaveBeenCalledTimes(calls);
    });

    it("takes Android's context menu for the long press, and keeps the menu shut", () => {
        const onlongpress = vi.fn<() => void>();
        render(Header, { children, onlongpress });

        expect(holdUntilContextMenu(title())).toBe(true);
        expect(onlongpress).toHaveBeenCalledExactlyOnceWith();

        vi.advanceTimersByTime(LONG_PRESS_MS);

        expect(onlongpress).toHaveBeenCalledExactlyOnceWith();
    });

    it("leaves a right click's context menu alone", () => {
        const onlongpress = vi.fn<() => void>();
        render(Header, { children, onlongpress });

        pressDown(title(), { button: 2 });
        const opened = title().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        vi.advanceTimersByTime(LONG_PRESS_MS);

        expect(opened).toBe(true);
        expect(onlongpress).not.toHaveBeenCalled();
    });

    it('stops listening once onlongpress is taken away', () => {
        const onlongpress = vi.fn<() => void>();
        const { rerender } = render<{ children: typeof children; onlongpress: (() => void) | undefined }>(Header, {
            children,
            onlongpress,
        });

        pressDown(title());
        rerender({ onlongpress: undefined });
        vi.advanceTimersByTime(LONG_PRESS_MS);
        pressDown(title());
        vi.advanceTimersByTime(LONG_PRESS_MS);

        expect(onlongpress).not.toHaveBeenCalled();
    });

    // Holding selectable text starts a selection, which on a phone takes over the press
    it.each([
        { name: 'with', onlongpress: vi.fn<() => void>(), userSelect: 'none' },
        { name: 'without', onlongpress: undefined, userSelect: 'auto' },
    ])('lets the title be selected only $name onlongpress', ({ onlongpress, userSelect }) => {
        render(Header, { children, onlongpress });

        expect(getComputedStyle(title()).userSelect).toBe(userSelect);
    });
});
