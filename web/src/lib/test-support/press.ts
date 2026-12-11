/** Puts a finger down on the element. */
export function pressDown(element: Element, { clientX = 0, clientY = 0, button = 0 } = {}): void {
    element.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button, clientX, clientY, pointerType: 'touch' }),
    );
}

/**
 * Holds a finger on the element until Android opens its context menu, as a phone's long press does there.
 *
 * @returns whether the page kept the menu shut
 */
export function holdUntilContextMenu(element: Element): boolean {
    pressDown(element);
    return !element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
}
