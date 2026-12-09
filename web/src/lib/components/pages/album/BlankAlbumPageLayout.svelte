<!--
    @component
  
    Layout of an album page for displaying waiting or error.
    For use when you don't actually have an image to display.
-->
<script lang="ts">
    import SiteLayout from '#lib/components/site/SiteLayout.svelte';
    import Header from '#lib/components/site/Header.svelte';
    import Nav from '#lib/components/site/nav/Nav.svelte';
    import PrevButton from '#lib/components/site/nav/PrevButton.svelte';
    import UpButton from '#lib/components/site/nav/UpButton.svelte';
    import NextButton from '#lib/components/site/nav/NextButton.svelte';
    import FullPageMessage from '#lib/components/site/FullPageMessage.svelte';
    import type { Snippet } from 'svelte';
    import { shareHost } from '#lib/utils/shareLinks.ts';

    interface Props {
        title: string;
        hideFooter?: boolean | undefined;
        children?: Snippet | undefined;
    }

    let { title, hideFooter = false, children }: Props = $props();
    // As the day album's page, which this stands in for, has none for a reader shown one album alone.
    const showNav = !shareHost.isolated;
</script>

<svelte:head>
    <title>{title}</title>
</svelte:head>

<SiteLayout {hideFooter}>
    <Header hideBottomBorder={showNav} />
    {#if showNav}
        <Nav>
            <PrevButton />
            <UpButton />
            <NextButton />
        </Nav>
    {/if}
    <FullPageMessage>
        {@render children?.()}
    </FullPageMessage>
</SiteLayout>
