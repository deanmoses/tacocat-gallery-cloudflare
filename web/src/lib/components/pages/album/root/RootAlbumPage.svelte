<!--
  @component

  Page displaying the root album
-->
<script lang="ts">
    import SiteLayout from '#lib/components/site/SiteLayout.svelte';
    import Header from '#lib/components/site/Header.svelte';
    import ResponsiveTitle from '#lib/components/site/ResponsiveTitle.svelte';
    import PageContent from '#lib/components/site/PageContent.svelte';
    import Sidebar from '#lib/components/site/Sidebar.svelte';
    import MainContent from '#lib/components/site/MainContent.svelte';
    import Thumbnails from '#lib/components/site/Thumbnails.svelte';
    import AlbumThumbnail from '#lib/components/site/AlbumThumbnail.svelte';
    import LatestAlbumThumbnail from './LatestAlbumThumbnail.svelte';
    import type { Album } from '#lib/models/GalleryItemInterfaces.ts';
    import { siteShortTitle, siteTitle } from '#lib/utils/config.ts';
    import AdminToggle from '#lib/components/site/AdminToggle.svelte';
    import { sessionStore } from '#lib/stores/SessionStore.svelte.ts';
    import { goToLogin } from '#lib/utils/login.ts';

    interface Props {
        album: Album;
    }

    let { album }: Props = $props();

    let sortedAlbums = $derived([...album.albums].sort((first, second) => second.path.localeCompare(first.path)));
    import { albumActivity } from '#lib/stores/AlbumState.svelte.ts';
</script>

<svelte:head>
    <title>The Moses Family</title>
</svelte:head>

<AdminToggle />
<SiteLayout>
    <Header hideSiteTitle onlongpress={sessionStore.isAdmin ? undefined : goToLogin}>
        <ResponsiveTitle shortTitle={siteShortTitle()} title={siteTitle()} />
    </Header>
    <PageContent>
        <Sidebar>
            <LatestAlbumThumbnail />
        </Sidebar>
        <MainContent>
            <Thumbnails>
                {#each sortedAlbums as childAlbum (childAlbum.path)}
                    <AlbumThumbnail
                        activity={albumActivity(childAlbum.path)}
                        href={childAlbum.href}
                        thumbnailUrlInfo={childAlbum.thumbnailUrlInfo}
                        title={childAlbum.title}
                    />
                {/each}
            </Thumbnails>
        </MainContent>
    </PageContent>
</SiteLayout>
