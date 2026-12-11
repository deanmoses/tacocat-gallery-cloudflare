<!--
  @component 
  
  Button to create new year album
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import CreateIcon from '#lib/components/site/icons/CreateIcon.svelte';
    import { albumCreateMachine } from '#lib/stores/admin/AlbumCreateMachine.svelte.ts';
    import { albumLoadMachine } from '#lib/stores/AlbumLoadMachine.svelte.ts';
    import { sanitizeAlbumName } from '#lib/utils/albumName.ts';
    import { albumPath, isYearAlbumPath } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';
    import TextDialog from './TextDialog.svelte';

    let show: boolean = $derived(page.url.pathname === '/'); // Show this button only on root album
    let dialog: { show: () => void } | undefined = $state();

    function yearAlbumName(): string {
        const d = new Date();
        return d.getFullYear().toString();
    }

    function onButtonClick(): void {
        dialog?.show();
    }

    function onNewAlbumName(newAlbumName: string): void {
        const newAlbumPath = albumPath('/', newAlbumName);
        albumCreateMachine.createAlbum(newAlbumPath);
        void goto(newAlbumPath);
    }

    async function validateYearAlbumName(albumName: string): Promise<string | undefined> {
        const newAlbumPath = albumPath('/', albumName);
        if (!isYearAlbumPath(newAlbumPath)) return 'not a year, bruh';
        if (await albumLoadMachine.albumExists(newAlbumPath)) return 'already exists';
        return undefined; // name is valid
    }
</script>

{#if show}
    <AdminMenuItem onclick={onButtonClick}>
        {#snippet icon()}<CreateIcon />{/snippet}
        New Year Album
    </AdminMenuItem>
    <TextDialog
        bind:this={dialog}
        initialValue={yearAlbumName()}
        inputmode="numeric"
        onNewValue={onNewAlbumName}
        sanitizor={sanitizeAlbumName}
        title="New Year!"
        validator={validateYearAlbumName}
    />
{/if}
