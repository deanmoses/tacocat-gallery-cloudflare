import type { Attachment } from 'svelte/attachments';
import {
    type Rect,
    type Selection,
    clickSelection,
    edgeScrollStep,
    paintSelection,
    rectBetween,
    rectangleSelection,
    rectsOverlap,
} from '#lib/utils/selectionMaths.ts';

export interface SelectableOptions {
    /** The indexes selected now */
    selected: ReadonlySet<number>;
    onselect: (selected: Set<number>) => void;
    /** The rectangle being dragged, in the node's scrolled content, or undefined when none is */
    onrectangle: (rectangle: Rect | undefined) => void;
}

/** A pointer has to travel this far before a press becomes a drag, in pixels */
const MOUSE_DRAG_THRESHOLD = 5;
const TOUCH_DRAG_THRESHOLD = 10;
/** How long a finger rests on an item before dragging it selects rather than scrolls */
const LONG_PRESS_MS = 350;

type Drag =
    | {
          kind: 'rectangle';
          start: { x: number; y: number };
          base: Set<number>;
          range: boolean;
          toggle: boolean;
          downIndex: number | undefined;
          moved: boolean;
          clientX: number;
          clientY: number;
      }
    | { kind: 'paint'; startIndex: number; adding: boolean; base: Set<number>; clientX: number; clientY: number };

/**
 * Makes the children of a scrolling element that carry `data-index` selectable, each by its index.
 *
 * With a mouse, trackpad or pen it is a desktop file manager: click, Command- or Control-click, shift-click, and a
 * dragged rectangle. With a finger, a tap toggles an item, a press held then dragged selects or deselects a run, and a
 * plain swipe scrolls. Either drag scrolls the element when held near its top or bottom.
 */
export function selectable(options: () => SelectableOptions): Attachment<HTMLElement> {
    return (node) => {
        let anchor: number | undefined;
        let drag: Drag | undefined;
        let press: { x: number; y: number; index: number | undefined; moved: boolean } | undefined;
        let pressTimer: ReturnType<typeof setTimeout> | undefined;
        let frame = 0;

        function indexAt(clientX: number, clientY: number): number | undefined {
            const item = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-index]');
            return item && node.contains(item) ? Number(item.dataset['index']) : undefined;
        }

        /** A viewport point in the node's scrolled content, so a rectangle keeps its start as the node scrolls */
        function toContent(clientX: number, clientY: number): { x: number; y: number } {
            const bounds = node.getBoundingClientRect();
            return { x: clientX - bounds.left + node.scrollLeft, y: clientY - bounds.top + node.scrollTop };
        }

        function current(): Selection {
            return { selected: new Set(options().selected), anchor };
        }

        function apply(next: Selection): void {
            ({ anchor } = next);
            options().onselect(next.selected);
        }

        // Mouse, trackpad and pen

        function onpointerdown(event: PointerEvent): void {
            if (event.pointerType === 'touch' || event.button !== 0) return;
            event.preventDefault();
            node.setPointerCapture(event.pointerId);
            drag = {
                kind: 'rectangle',
                start: toContent(event.clientX, event.clientY),
                base: new Set(options().selected),
                range: event.shiftKey,
                toggle: event.metaKey || event.ctrlKey,
                downIndex: indexAt(event.clientX, event.clientY),
                moved: false,
                clientX: event.clientX,
                clientY: event.clientY,
            };
        }

        function onpointermove(event: PointerEvent): void {
            if (drag?.kind !== 'rectangle') return;
            drag.clientX = event.clientX;
            drag.clientY = event.clientY;
            const point = toContent(event.clientX, event.clientY);
            if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < MOUSE_DRAG_THRESHOLD)
                return;
            drag.moved = true;
            stretchRectangle();
            startAutoScroll();
        }

        function onpointerup(): void {
            if (drag?.kind !== 'rectangle') return;
            if (!drag.moved) apply(clickSelection(current(), drag.downIndex, drag));
            drag = undefined;
            options().onrectangle(undefined);
            stopAutoScroll();
        }

        function stretchRectangle(): void {
            if (drag?.kind !== 'rectangle') return;
            const rectangle = rectBetween(drag.start, toContent(drag.clientX, drag.clientY));
            options().onrectangle(rectangle);
            const hits: number[] = [];
            for (const item of node.querySelectorAll<HTMLElement>('[data-index]')) {
                const bounds = item.getBoundingClientRect();
                const corner = toContent(bounds.left, bounds.top);
                if (rectsOverlap(rectangle, { ...corner, width: bounds.width, height: bounds.height })) {
                    hits.push(Number(item.dataset['index']));
                }
            }
            options().onselect(rectangleSelection(drag.base, hits, drag));
        }

        // Touch

        function ontouchstart(event: TouchEvent): void {
            const [touch] = event.touches;
            clearTimeout(pressTimer);
            if (event.touches.length !== 1 || !touch) {
                press = undefined;
                return;
            }
            const pressed = {
                x: touch.clientX,
                y: touch.clientY,
                index: indexAt(touch.clientX, touch.clientY),
                moved: false,
            };
            press = pressed;
            pressTimer = setTimeout(() => {
                if (pressed.index === undefined || pressed.moved || press !== pressed) return;
                drag = {
                    kind: 'paint',
                    startIndex: pressed.index,
                    adding: !options().selected.has(pressed.index),
                    base: new Set(options().selected),
                    clientX: pressed.x,
                    clientY: pressed.y,
                };
                paint();
            }, LONG_PRESS_MS);
        }

        function ontouchmove(event: TouchEvent): void {
            const [touch] = event.touches;
            if (!touch) return;
            if (drag?.kind === 'paint') {
                event.preventDefault();
                drag.clientX = touch.clientX;
                drag.clientY = touch.clientY;
                paint();
                startAutoScroll();
            } else if (press && Math.hypot(touch.clientX - press.x, touch.clientY - press.y) > TOUCH_DRAG_THRESHOLD) {
                press.moved = true;
                clearTimeout(pressTimer);
            }
        }

        function ontouchend(event: TouchEvent): void {
            clearTimeout(pressTimer);
            if (drag?.kind === 'paint') {
                event.preventDefault();
                drag = undefined;
                stopAutoScroll();
            } else if (press && !press.moved && press.index !== undefined) {
                // Stops the mouse events a browser makes up after a tap
                event.preventDefault();
                apply(clickSelection(current(), press.index, { range: false, toggle: true }));
            }
            press = undefined;
        }

        function paint(): void {
            if (drag?.kind !== 'paint') return;
            const index = indexAt(drag.clientX, drag.clientY);
            if (index === undefined) return;
            options().onselect(paintSelection(drag.base, drag.startIndex, index, drag.adding));
        }

        // Scrolling while a drag is held near the top or bottom edge

        function tick(): void {
            if (!drag) {
                frame = 0;
                return;
            }
            const bounds = node.getBoundingClientRect();
            const step = edgeScrollStep(drag.clientY, bounds.top, bounds.bottom);
            if (step !== 0) {
                node.scrollTop += step;
                if (drag.kind === 'rectangle') stretchRectangle();
                else paint();
            }
            frame = requestAnimationFrame(tick);
        }

        function startAutoScroll(): void {
            if (frame === 0) frame = requestAnimationFrame(tick);
        }

        function stopAutoScroll(): void {
            cancelAnimationFrame(frame);
            frame = 0;
        }

        node.addEventListener('pointerdown', onpointerdown);
        node.addEventListener('pointermove', onpointermove);
        node.addEventListener('pointerup', onpointerup);
        node.addEventListener('pointercancel', onpointerup);
        node.addEventListener('touchstart', ontouchstart, { passive: true });
        // Not passive, so that a held drag can stop the scroll it would otherwise be
        node.addEventListener('touchmove', ontouchmove, { passive: false });
        node.addEventListener('touchend', ontouchend, { passive: false });
        node.addEventListener('touchcancel', ontouchend, { passive: false });

        return () => {
            clearTimeout(pressTimer);
            stopAutoScroll();
            node.removeEventListener('pointerdown', onpointerdown);
            node.removeEventListener('pointermove', onpointermove);
            node.removeEventListener('pointerup', onpointerup);
            node.removeEventListener('pointercancel', onpointerup);
            node.removeEventListener('touchstart', ontouchstart);
            node.removeEventListener('touchmove', ontouchmove);
            node.removeEventListener('touchend', ontouchend);
            node.removeEventListener('touchcancel', ontouchend);
        };
    };
}
