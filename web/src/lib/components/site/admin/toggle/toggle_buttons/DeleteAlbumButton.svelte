<!--
  @component 
  
  Button to delete album
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import DeleteIcon from '#lib/components/site/icons/DeleteIcon.svelte';
    import type { AlbumEntry } from '#lib/models/album.ts';
    import { albumDeleteMachine } from '#lib/stores/admin/AlbumDeleteMachine.svelte.ts';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import { isDayAlbumPath, isYearAlbumPath, parentPathOf, pathOfUrl } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';

    let albumPath = $derived(pathOfUrl(page.url.pathname));
    let isValidPath = $derived(isDayAlbumPath(albumPath) || isYearAlbumPath(albumPath));
    let albumEntry = $derived(albumState.albums.get(albumPath));
    // Show this button on year and day albums but not root albums, and only if they don't have children
    let show: boolean = $derived(isValidPath && !hasChildren(albumEntry));

    function hasChildren(entry: AlbumEntry | undefined): boolean {
        return Boolean(entry?.album?.albums.length) || Boolean(entry?.album?.media.length);
    }

    function onDeleteButtonClick(): void {
        albumDeleteMachine.deleteAlbum(albumPath);
        void goto(parentPathOf(albumPath));
    }
</script>

{#if show}
    <AdminMenuItem danger onclick={onDeleteButtonClick}>
        {#snippet icon()}<DeleteIcon />{/snippet}
        Delete
    </AdminMenuItem>
{/if}
