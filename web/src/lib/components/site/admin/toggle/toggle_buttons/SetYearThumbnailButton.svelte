<!--
  @component 
  
  Button to set which media item's thumbnail will be used as the year's thumbnail.
-->
<script lang="ts">
    import { page } from '$app/state';
    import { isMediaPath, parentPathOf } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';
    import SetYearThumbnailConfirmDialog from './SetYearThumbnailConfirmDialog.svelte';
    import StarIcon from '#lib/components/site/icons/StarIcon.svelte';
    import { albumThumbnailSetMachine } from '#lib/stores/admin/AlbumThumbnailSetMachine.svelte.ts';

    let path: string = $derived(page.url.pathname);
    let show: boolean = $derived(isMediaPath(path)); // Show this button only on media pages
    let dialog: { show: () => void } | undefined = $state();

    function onclick(): void {
        dialog?.show();
    }

    function onConfirm(): void {
        const yearAlbumPath = parentPathOf(parentPathOf(path));
        albumThumbnailSetMachine.setAlbumThumbnail(yearAlbumPath, path);
    }
</script>

{#if show}
    <AdminMenuItem {onclick} title="Set thumbnail for year">
        {#snippet icon()}<StarIcon />{/snippet}
        Year
    </AdminMenuItem>
    <SetYearThumbnailConfirmDialog bind:this={dialog} {onConfirm} />
{/if}
