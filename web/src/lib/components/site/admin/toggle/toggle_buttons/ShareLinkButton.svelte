<!--
  @component

  Copies the link that shows a day album, and nothing else of the gallery, to whoever it is sent to
-->
<script lang="ts">
    import { page } from '$app/state';
    import { toast } from '@zerodevx/svelte-toast';
    import { isDayAlbumPath, pathOfUrl } from '@tacocat-gallery/shared';
    import ControlStripButton from '../../edit_controls/buttons/ControlStripButton.svelte';
    import MaskIcon from '#lib/components/site/icons/MaskIcon.svelte';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import { copyOnceKnown, fetchShareLink } from '#lib/utils/shareLinkCopy.ts';

    let albumPath: string = $derived(pathOfUrl(page.url.pathname));
    // Only a day album has a share link, and a reader sent one to an unpublished album would find nothing there
    let show: boolean = $derived(
        isDayAlbumPath(albumPath) && albumState.albums.get(albumPath)?.album?.published === true,
    );

    // Nothing is awaited before the clipboard is written to, since Safari takes the write only within the click.
    function onclick(): void {
        const link = fetchShareLink(albumPath);
        void copyOnceKnown(link).then(
            () => toast.push('Share link copied'),
            async () => {
                // The browser refused the clipboard, or there is no link to copy.
                try {
                    toast.push(`Copy the share link: ${await link}`, { initial: 0 });
                } catch (error) {
                    toast.push(`Error making share link: ${error instanceof Error ? error.message : String(error)}`);
                }
            },
        );
    }
</script>

{#if show}
    <ControlStripButton {onclick} title="Copy a link that shows this album and nothing else">
        <MaskIcon />Link
    </ControlStripButton>
{/if}
