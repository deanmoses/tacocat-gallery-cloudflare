<!--
  @component 
  
  Layout for day album pages
-->
<script lang="ts">
    import SiteLayout from '#lib/components/site/SiteLayout.svelte';
    import Header from '#lib/components/site/Header.svelte';
    import Nav from '#lib/components/site/nav/Nav.svelte';
    import PageContent from '#lib/components/site/PageContent.svelte';
    import MainContent from '#lib/components/site/MainContent.svelte';
    import Thumbnails from '#lib/components/site/Thumbnails.svelte';
    import UnpublishedIcon from '#lib/components/site/icons/UnpublishedIcon.svelte';
    import type { Snippet } from 'svelte';
    import { shareHost } from '#lib/utils/shareLinks.ts';
    import { sessionStore } from '#lib/stores/SessionStore.svelte.ts';
    import { goToLogin } from '#lib/utils/login.ts';

    interface Props {
        title: string;
        published: boolean;
        editControls?: Snippet | undefined;
        nav?: Snippet | undefined;
        caption?: Snippet | undefined;
        thumbnails?: Snippet | undefined;
    }

    let { title, published, editControls, nav, caption, thumbnails }: Props = $props();

    let unpublished = $derived(!published);
    // Every nav button of an album leads out of it, so a reader shown this album alone gets no row of them.
    const showNav = !shareHost.isolated;
</script>

<svelte:head>
    <title>{title}</title>
</svelte:head>

{@render editControls?.()}
<SiteLayout>
    <Header hideBottomBorder={showNav} onlongpress={sessionStore.isAdmin || shareHost.isolated ? undefined : goToLogin}>
        {title}
    </Header>
    {#if showNav}
        <Nav>
            {@render nav?.()}
        </Nav>
    {/if}
    <PageContent>
        <MainContent>
            <section class="caption" aria-label="Album description">
                {@render caption?.()}
            </section>
            <section aria-label="Thumbnails">
                <Thumbnails>
                    {@render thumbnails?.()}
                </Thumbnails>
            </section>
            {#if unpublished}
                <div class="unpublished">
                    <UnpublishedIcon size="3em" />
                </div>
            {/if}
        </MainContent>
    </PageContent>
</SiteLayout>

<style>
    .unpublished {
        display: flex;
        justify-content: right;
    }
</style>
