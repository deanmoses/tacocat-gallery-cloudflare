<!--
  @component 
  
  Button to re-crop thumbnail of a media item.  
  For videos, this crops a thumbnail of the video's poster frame.
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import CropIcon from '#lib/components/site/icons/CropIcon.svelte';
    import { isMediaPath } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';

    let path: string = $derived(page.url.pathname);
    let show: boolean = $derived(isMediaPath(path)); // Show this button only on media pages
    function onCropButtonClick(): void {
        void goto(`${path}/crop`);
    }
</script>

{#if show}
    <AdminMenuItem onclick={onCropButtonClick} title="Re-crop thumbnail">
        {#snippet icon()}<CropIcon />{/snippet}
        Crop
    </AdminMenuItem>
{/if}
