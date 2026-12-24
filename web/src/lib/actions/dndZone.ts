import { type Attachment, fromAction } from 'svelte/attachments';
import { type DndEvent, type Item, type Options, dndzone } from 'svelte-dnd-action';

function isDrag<T extends Item>(event: Event): event is CustomEvent<DndEvent<T>> {
    return event instanceof CustomEvent;
}

/**
 * The library's drag zone as an attachment. `ondrag` hears both of its events, the order while a drag is under way
 * and the order it ends in.
 */
export function dndZone<T extends Item>(
    options: () => Options<T>,
    ondrag: (items: T[]) => void,
): Attachment<HTMLElement> {
    const zone = fromAction(dndzone<T>, options);
    return (node) => {
        function listener(event: Event): void {
            if (isDrag<T>(event)) ondrag(event.detail.items);
        }
        node.addEventListener('consider', listener);
        node.addEventListener('finalize', listener);
        zone(node);
        return () => {
            node.removeEventListener('consider', listener);
            node.removeEventListener('finalize', listener);
        };
    };
}
