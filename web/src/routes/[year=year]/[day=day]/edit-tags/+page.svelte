<script lang="ts">
    import type { PageProps } from './$types';
    import AlbumErrorPage from '#lib/components/pages/album/AlbumErrorPage.svelte';
    import AlbumLoadingPage from '#lib/components/pages/album/AlbumLoadingPage.svelte';
    import DayAlbumRouting from '#lib/components/pages/album/day/DayAlbumRouting.svelte';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import { sessionStore } from '#lib/stores/SessionStore.svelte.ts';

    let { data }: PageProps = $props();
    let albumPath = $derived(data.albumPath);
    let album = $derived(albumState.albums.get(albumPath)?.album);
</script>

{#if sessionStore.isAdmin}
    <DayAlbumRouting {albumPath}>
        {#snippet loaded()}
            {#if album}
                {#await import('#lib/components/pages/tags/TagEditPage.svelte') then { default: TagEditPage }}
                    <TagEditPage {album} />
                {/await}
            {/if}
        {/snippet}
    </DayAlbumRouting>
{:else if sessionStore.isCheckingAuth}
    <AlbumLoadingPage />
{:else}
    <!-- The same answer as a path with no page, so the editor is no different to a guest from a mistyped URL -->
    <AlbumErrorPage>
        <p>Page not found</p>
        <p><a href="/">Go back home?</a></p>
    </AlbumErrorPage>
{/if}
