<!-- 
    @component 
    
    Layout of a media page
-->
<script lang="ts">
    import SiteLayout from '#lib/components/site/SiteLayout.svelte';
    import Header from '#lib/components/site/Header.svelte';
    import PageContent from '#lib/components/site/PageContent.svelte';
    import Nav from '#lib/components/site/nav/Nav.svelte';
    import type { Snippet } from 'svelte';

    interface Props {
        title: string;
        titleEditor?: Snippet | undefined;
        caption?: Snippet | undefined;
        imageHtml?: Snippet | undefined;
        nav?: Snippet | undefined;
        editControls?: Snippet | undefined;
    }

    let { title, titleEditor, caption, imageHtml, nav, editControls }: Props = $props();
</script>

<svelte:head>
    <title>{title}</title>
</svelte:head>

<SiteLayout>
    {@render editControls?.()}
    {#if titleEditor}
        <Header hideSearch hideSiteTitle hideWhenSmall>
            {@render titleEditor()}
        </Header>
    {:else if title}
        <Header hideSearch hideSiteTitle hideWhenSmall>
            {title}
        </Header>
    {/if}
    <PageContent>
        <main>
            {#if caption}
                <section class="caption" aria-label="Caption">
                    {@render caption()}
                </section>
            {/if}
            <div class="nav-and-media">
                {#if nav}
                    <Nav>
                        {@render nav()}
                    </Nav>
                {/if}
                <section aria-label="Media">
                    {@render imageHtml?.()}
                </section>
            </div>
        </main>
    </PageContent>
</SiteLayout>

<style>
    main {
        flex: 3;
        display: flex;
        gap: calc(var(--default-padding) * 2);
        padding: calc(var(--default-padding) * 2);
        background-color: #ffffff;
    }

    @media screen and (width <= 975px) {
        main {
            flex-direction: column;
        }
    }

    .caption {
        flex: 1;
    }

    .nav-and-media {
        flex: 3;
    }

    /*
        Beside the caption, the media sits at the top of the window, so it is offered the window's height less what
        surrounds it: the page's padding and border, the header, the nav and the white below the media. Below the
        breakpoint the caption sits above the media at a height of its own, so there is nothing to fit.
    */
    @media screen and (width > 975px) {
        .nav-and-media {
            --media-fit-height: max(450px, 100dvh - 142px);
        }
    }
</style>
