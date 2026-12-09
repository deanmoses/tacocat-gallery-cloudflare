<script lang="ts">
    import { page } from '$app/state';
    import AlbumErrorPage from '#lib/components/pages/album/AlbumErrorPage.svelte';
    import { shareHref } from '#lib/utils/shareLinks.ts';

    // The gallery's home, which a reader shown one album alone is given no way to.
    let homeHref = $derived(shareHref('/'));
</script>

<AlbumErrorPage>
    {#if page.status === 404}
        <p>Page not found</p>
    {:else}
        <p>{page.error?.message}</p>
    {/if}
    {#if homeHref !== undefined}
        <p><a href={homeHref}>Go back home?</a></p>
    {/if}
</AlbumErrorPage>
