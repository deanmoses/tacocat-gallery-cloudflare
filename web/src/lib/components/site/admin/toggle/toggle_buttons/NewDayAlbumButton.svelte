<!--
  @component 
  
  Button to create new day album
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import CreateIcon from '#lib/components/site/icons/CreateIcon.svelte';
    import { albumCreateMachine } from '#lib/stores/admin/AlbumCreateMachine.svelte.ts';
    import { isYearAlbumPath, pathOfUrl } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';
    import DayAlbumDialog from './DayAlbumDialog.svelte';

    let yearPath: string = $derived(pathOfUrl(page.url.pathname));
    let show: boolean = $derived(isYearAlbumPath(yearPath)); // Show this button only on year albums
    let dialog: { show: () => void } | undefined = $state();

    function onButtonClick(): void {
        dialog?.show();
    }

    function onChoose(newAlbumPath: string): void {
        albumCreateMachine.createAlbum(newAlbumPath);
        void goto(newAlbumPath);
    }
</script>

{#if show}
    <AdminMenuItem onclick={onButtonClick}>
        {#snippet icon()}<CreateIcon />{/snippet}
        New Album
    </AdminMenuItem>
    <DayAlbumDialog bind:this={dialog} {onChoose} title="New Album" {yearPath} />
{/if}
