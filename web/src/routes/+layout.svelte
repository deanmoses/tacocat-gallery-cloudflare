<script lang="ts">
    import '#lib/styles/reset.css';
    import '#lib/styles/global.css';
    import '#lib/styles/years.css';
    import type { LayoutProps } from './$types';
    import { handleKeyboardNavigation } from '#lib/utils/keyboard-navigation.ts';
    import { beforeNavigate, goto } from '$app/navigation';
    import { updated } from '$app/state';
    import type { Album } from '#lib/models/GalleryItemInterfaces.ts';
    import { sessionStore } from '#lib/stores/SessionStore.svelte.ts';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import { onMount } from 'svelte';
    import { currentGalleryPath, shareHref } from '#lib/utils/shareLinks.ts';

    let { children }: LayoutProps = $props();

    // Who is logged in, asked once per document load.
    onMount(() => {
        sessionStore.fetchUserStatus();
    });

    // A release deletes the old build's files, which a page this tab has not shown yet may need, so once SvelteKit has
    // seen a new release (on the tab regaining focus or becoming visible, or its hourly poll) the next navigation loads
    // the destination whole, in the new build.
    beforeNavigate(({ willUnload, to }) => {
        if (updated.current && !willUnload && to?.url) location.href = to.url.href;
    });

    /**
     * Handle keyboard navigation
     */
    function onkeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented) return;
        if (albumState.editMode) return; // in edit mode, arrow keys are needed for editing

        const currentPath = currentGalleryPath();
        if (currentPath === undefined) return;
        const newPath = handleKeyboardNavigation(event.key, currentPath, getAlbum);
        const href = shareHref(newPath ?? undefined);
        if (href !== undefined) void goto(href);
    }

    /**
     * Get album from store
     *
     * @param path path to album
     */
    function getAlbum(path: string): Album | undefined {
        return albumState.albums.get(path)?.album;
    }
</script>

{@render children()}
{#if sessionStore.isAdmin || sessionStore.hasBeenLoggedIn}
    <!--
        Toast component for admin notifications.
        Uses hasBeenLoggedIn so toasts remain visible even after logout
        (e.g., "session expired" errors). Lazy loaded so users who have
        never logged in don't pay the bundle cost.
    -->
    {#await import('@zerodevx/svelte-toast') then { SvelteToast }}
        <SvelteToast />
    {/await}
{/if}
<svelte:window {onkeydown} />
