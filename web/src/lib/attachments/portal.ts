import type { Attachment } from 'svelte/attachments';

/**
 * Moves an element to be a direct child of <body>, and removes it when its component goes.
 * Useful for dialogs/modals that need to escape parent CSS like display:none.
 */
export const portal: Attachment<HTMLElement> = (node) => {
    document.body.append(node);
    return () => {
        node.remove();
    };
};
