<!--
  @component

  Button to open the tag editor for a day album's media
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import TagIcon from '#lib/components/site/icons/TagIcon.svelte';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import { isDayAlbumPath, pathOfUrl } from '@tacocat-gallery/shared';
    import AdminMenuItem from '../AdminMenuItem.svelte';

    let dayPath: string = $derived(pathOfUrl(page.url.pathname));
    let show: boolean = $derived(
        isDayAlbumPath(dayPath) && (albumState.albums.get(dayPath)?.album?.media.length ?? 0) > 0,
    );

    function onclick(): void {
        void goto(`${dayPath}edit-tags`);
    }
</script>

{#if show}
    <AdminMenuItem {onclick} title="Keywords on photos & videos">
        {#snippet icon()}<TagIcon />{/snippet}
        Tags
    </AdminMenuItem>
{/if}
