<!--
  @component

  Route to the different loading / error / display statuses of a media item (image or video)
-->
<script lang="ts">
    import { AlbumLoadStatus, DeleteStatus, RenameStatus, UploadState } from '$lib/models/album';
    import MediaLoadingPage from './MediaLoadingPage.svelte';
    import HomeIcon from '$lib/components/site/icons/HomeIcon.svelte';
    import type { Media } from '$lib/models/GalleryItemInterfaces';
    import MediaProcessingPage from './MediaProcessingPage.svelte';
    import AlbumErrorPage from '../album/AlbumErrorPage.svelte';
    import type { Snippet } from 'svelte';
    import { albumState, getMediaRename, getUpload } from '$lib/stores/AlbumState.svelte';
    import { goto } from '$app/navigation';
    import { shareHref } from '$lib/utils/shareLinks';

    interface Props {
        albumPath: string;
        mediaPath: string;
        media: Media | undefined;
        loaded?: Snippet | undefined;
    }
    let { albumPath, mediaPath, media, loaded }: Props = $props();

    let albumLoadStatus = $derived(albumState.albums.get(albumPath)?.loadStatus);
    let uploadStatus = $derived(getUpload(mediaPath)?.status);
    let rename = $derived(getMediaRename(mediaPath));
    let renameStatus = $derived(rename?.status);
    let deleteStatus = $derived(albumState.mediaDeletes.get(mediaPath)?.status);

    // Once the server has renamed the item this page's path is the old one, so move to the new, in place of it in history
    $effect(() => {
        if (rename?.status === RenameStatus.RENAMED && rename.oldPath === mediaPath) {
            void goto(rename.newPath, { replaceState: true });
        }
    });

    // The gallery's home, which a reader shown one album alone is given no way to.
    let homeHref = $derived(shareHref('/'));
</script>

{#if uploadStatus}
    {#if UploadState.UPLOAD_NOT_STARTED === uploadStatus}
        <MediaProcessingPage title="Upload Not Started" />
    {:else if UploadState.UPLOADING === uploadStatus}
        <MediaProcessingPage title="Upload In Progress" />
    {:else if UploadState.PROCESSING === uploadStatus}
        <MediaProcessingPage title="Upload Processing" />
    {:else}
        <AlbumErrorPage>Unknown upload status: [{uploadStatus}]</AlbumErrorPage>
    {/if}
{:else if RenameStatus.IN_PROGRESS === renameStatus || RenameStatus.RENAMED === renameStatus}
    <MediaProcessingPage title="Rename In Progress" />
{:else if DeleteStatus.IN_PROGRESS === deleteStatus}
    <MediaProcessingPage title="Delete In Progress" />
{:else if !albumLoadStatus}
    <MediaLoadingPage />
{:else if AlbumLoadStatus.NOT_LOADED === albumLoadStatus}
    <MediaLoadingPage />
{:else if AlbumLoadStatus.LOADING === albumLoadStatus}
    <MediaLoadingPage />
{:else if AlbumLoadStatus.LOADED === albumLoadStatus}
    {#if media}
        {@render loaded?.()}
    {:else}
        <AlbumErrorPage title="Media Not Found">
            <p>Media not found</p>
            {#if homeHref !== undefined}
                <p><a href={homeHref}>Go back <HomeIcon title="Home" />?</a></p>
            {/if}
        </AlbumErrorPage>
    {/if}
{:else if AlbumLoadStatus.ERROR_LOADING === albumLoadStatus}
    <AlbumErrorPage>
        <p>Error retrieving album</p>
        {#if homeHref !== undefined}
            <p><a href={homeHref}>Go back <HomeIcon title="Home" />?</a></p>
        {/if}
    </AlbumErrorPage>
{:else if AlbumLoadStatus.DOES_NOT_EXIST === albumLoadStatus}
    <AlbumErrorPage title="Album Not Found">
        <p>Album not found</p>
        {#if homeHref !== undefined}
            <p><a href={homeHref}>Go back <HomeIcon title="Home" />?</a></p>
        {/if}
    </AlbumErrorPage>
{:else}
    <AlbumErrorPage>Unknown status: [{albumLoadStatus}]</AlbumErrorPage>
{/if}
