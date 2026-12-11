<!--
  @component

  Button to upload multiple media items (images or videos) on a day album page
-->
<script lang="ts">
    import { page } from '$app/state';
    import UploadIcon from '#lib/components/site/icons/UploadIcon.svelte';
    import type { MediaItemToUpload } from '#lib/models/album.ts';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import { getSanitizedFiles, uploadMachine } from '#lib/stores/admin/UploadMachine.svelte.ts';
    import { acceptedExtensions } from '#lib/utils/fileFormats.ts';
    import { isDayAlbumPath, pathOfUrl } from '@tacocat-gallery/shared';
    import { markReplacements } from '#lib/utils/uploadUtils.ts';
    import AdminMenuItem from '../AdminMenuItem.svelte';
    import UploadReplaceConfirmDialog from './UploadReplaceConfirmDialog.svelte';

    let albumPath = $derived(pathOfUrl(page.url.pathname));
    let show = $derived(isDayAlbumPath(albumPath)); // Show this button only on day ablums

    let fileInput: HTMLInputElement | undefined = $state();
    let dialog: { show: (files: string[]) => void } | undefined = $state();
    let imagesToUpload: MediaItemToUpload[] = $state([]);

    function onUploadButtonClick(): void {
        fileInput?.click();
    }

    function onFilesSelected(): void {
        const files = fileInput?.files;
        if (!files) return;
        if (!isDayAlbumPath(albumPath)) throw new Error(`Invalid day album path: [${albumPath}]`);
        console.log(`I'll upload [${files.length}] images to album [${albumPath}]`);
        imagesToUpload = getSanitizedFiles(files, albumPath);
        const album = albumState.albums.get(albumPath)?.album;
        const collidingNames = markReplacements(imagesToUpload, album);
        if (collidingNames.length > 0) {
            dialog?.show(collidingNames);
        } else {
            uploadMachine.uploadMediaItems(albumPath, imagesToUpload);
        }
    }

    function onConfirm(): void {
        uploadMachine.uploadMediaItems(albumPath, imagesToUpload);
    }
</script>

{#if show}
    <AdminMenuItem onclick={onUploadButtonClick} title="Upload photos and videos to the album">
        {#snippet icon()}<UploadIcon />{/snippet}
        Upload
    </AdminMenuItem>
    <input
        bind:this={fileInput}
        style:display="none"
        accept={acceptedExtensions()}
        multiple
        onchange={onFilesSelected}
        type="file"
    />
    <UploadReplaceConfirmDialog bind:this={dialog} {onConfirm} />
{/if}
