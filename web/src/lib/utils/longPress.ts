import type { Attachment } from 'svelte/attachments';

/** How long a press must be held, about what a phone takes to open a context menu. */
export const LONG_PRESS_MS = 600;

/** How far a press may wander and still be held, so that a scroll starting there is not taken for one. */
const SLOP_PX = 10;

/**
 * Calls `onlongpress` when the element is held down, by a finger or by the mouse's main button.
 *
 * Android opens its context menu on a long press of its own, before this one's timer ends, so a context menu raised
 * during a press counts as the long press, and the menu is kept shut. iOS raises no context menu for a press.
 */
export function longPress(onlongpress: () => void): Attachment<HTMLElement> {
    return (node) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        let startX = 0;
        let startY = 0;

        function cancel(): void {
            clearTimeout(timer);
            timer = undefined;
        }

        function fire(): void {
            cancel();
            onlongpress();
        }

        function onpointerdown(event: PointerEvent): void {
            if (event.button !== 0) return;
            startX = event.clientX;
            startY = event.clientY;
            cancel();
            timer = setTimeout(fire, LONG_PRESS_MS);
        }

        function onpointermove(event: PointerEvent): void {
            if (timer !== undefined && Math.hypot(event.clientX - startX, event.clientY - startY) > SLOP_PX) cancel();
        }

        function oncontextmenu(event: MouseEvent): void {
            if (timer === undefined) return;
            event.preventDefault();
            fire();
        }

        node.addEventListener('pointerdown', onpointerdown);
        node.addEventListener('pointermove', onpointermove);
        node.addEventListener('pointerup', cancel);
        node.addEventListener('pointercancel', cancel);
        node.addEventListener('pointerleave', cancel);
        node.addEventListener('contextmenu', oncontextmenu);
        return () => {
            cancel();
            node.removeEventListener('pointerdown', onpointerdown);
            node.removeEventListener('pointermove', onpointermove);
            node.removeEventListener('pointerup', cancel);
            node.removeEventListener('pointercancel', cancel);
            node.removeEventListener('pointerleave', cancel);
            node.removeEventListener('contextmenu', oncontextmenu);
        };
    };
}
