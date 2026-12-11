import { getContext, setContext } from 'svelte';

const KEY = Symbol('admin menu');

export interface AdminMenuContext {
    /** Whether the menu's buttons are showing as the list its round button opens, rather than as the strip */
    readonly asList: boolean;
}

export function setAdminMenuContext(context: AdminMenuContext): void {
    setContext(KEY, context);
}

/** The menu a button is in; one rendered outside any menu is in no list. */
export function adminMenuContext(): AdminMenuContext {
    return getContext<AdminMenuContext | undefined>(KEY) ?? { asList: false };
}
