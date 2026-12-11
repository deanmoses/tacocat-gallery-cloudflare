<!--
  @component 
  
  Button to rename a day album
-->
<script lang="ts">
    import { page } from '$app/state';
    import RenameIcon from '#lib/components/site/icons/RenameIcon.svelte';
    import { albumRenameMachine } from '#lib/stores/admin/AlbumRenameMachine.svelte.ts';
    import { albumKey, isDayAlbumPath, parentPathOf, pathOfUrl } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';
    import DayAlbumDialog from './DayAlbumDialog.svelte';

    let dayPath: string = $derived(pathOfUrl(page.url.pathname));
    let show: boolean = $derived(isDayAlbumPath(dayPath)); // Show this button only on day albums
    let dialog: { show: () => void } | undefined = $state();

    function onButtonClick(): void {
        dialog?.show();
    }

    function onChoose(newAlbumPath: string): void {
        albumRenameMachine.renameDayAlbum(dayPath, newAlbumPath);
    }
</script>

{#if show}
    <AdminMenuItem onclick={onButtonClick} title="Move album to another day">
        {#snippet icon()}<RenameIcon />{/snippet}
        Rename
    </AdminMenuItem>
    <DayAlbumDialog
        bind:this={dialog}
        currentName={albumKey(dayPath)?.itemName}
        {onChoose}
        title="Rename Album"
        yearPath={parentPathOf(dayPath)}
    />
{/if}
