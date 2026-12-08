<!--
  @component 
  
  Route to the different loading / error / display statuses of a day album
-->
<script lang="ts">
    import AlbumLoadingPage from '$lib/components/pages/album/AlbumLoadingPage.svelte';
    import AlbumErrorPage from '$lib/components/pages/album/AlbumErrorPage.svelte';
    import { AlbumLoadStatus, CreateStatus, DeleteStatus, RenameStatus } from '$lib/models/album';
    import HomeIcon from '$lib/components/site/icons/HomeIcon.svelte';
    import AlbumProcessingPage from '../AlbumProcessingPage.svelte';
    import type { Snippet } from 'svelte';
    import { albumState, getAlbumRename } from '$lib/stores/AlbumState.svelte';
    import { goto } from '$app/navigation';
    import { shareHref } from '$lib/utils/shareLinks';

    interface Props {
        albumPath: string;
        loaded?: Snippet | undefined;
    }
    let { albumPath, loaded }: Props = $props();
    let loadStatus = $derived(albumState.albums.get(albumPath)?.loadStatus);
    let createStatus = $derived(albumState.albumCreates.get(albumPath)?.status);
    let rename = $derived(getAlbumRename(albumPath));
    let renameStatus = $derived(rename?.status);
    let deleteStatus = $derived(albumState.albumDeletes.get(albumPath)?.status);

    // Once the server has renamed the album this page's path is the old one, so move to the new, in place of it in history
    $effect(() => {
        if (rename?.status === RenameStatus.RENAMED && rename.oldPath === albumPath) {
            void goto(rename.newPath, { replaceState: true });
        }
    });

    // The gallery's home, which a reader shown one album alone is given no way to.
    let homeHref = $derived(shareHref('/'));
</script>

{#if CreateStatus.IN_PROGRESS === createStatus}
    <AlbumProcessingPage title="Create in progress" />
{:else if DeleteStatus.IN_PROGRESS === deleteStatus}
    <AlbumProcessingPage title="Delete in progress" />
{:else if RenameStatus.IN_PROGRESS === renameStatus || RenameStatus.RENAMED === renameStatus}
    <AlbumProcessingPage title="Rename in progress" />
{:else if !loadStatus}
    <AlbumLoadingPage />
{:else if AlbumLoadStatus.NOT_LOADED === loadStatus}
    <AlbumLoadingPage />
{:else if AlbumLoadStatus.LOADING === loadStatus}
    <AlbumLoadingPage />
{:else if AlbumLoadStatus.LOADED === loadStatus}
    {@render loaded?.()}
{:else if AlbumLoadStatus.ERROR_LOADING === loadStatus}
    <AlbumErrorPage>Error retrieving album</AlbumErrorPage>
{:else if AlbumLoadStatus.DOES_NOT_EXIST === loadStatus}
    <AlbumErrorPage title="Album Not Found">
        <p>Album does not exist.</p>
        {#if homeHref !== undefined}
            <p><a href={homeHref}>Go back <HomeIcon title="Home" />?</a></p>
        {/if}
    </AlbumErrorPage>
{:else}
    <AlbumErrorPage>Unknown album status: {loadStatus}</AlbumErrorPage>
{/if}
