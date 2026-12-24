<!--
  @component 
  
  Header of the site
-->
<script lang="ts">
    import SearchIcon from './icons/SearchIcon.svelte';
    import { page } from '$app/state';
    import { siteTitle } from '#lib/utils/config.ts';
    import { shareHost } from '#lib/utils/shareLinks.ts';
    import { longPress } from '#lib/attachments/longPress.ts';
    import type { Snippet } from 'svelte';

    interface Props {
        /** Hide the header on small viewports */
        hideWhenSmall?: boolean | undefined;

        /** Don't show the bottom border of the header.  Which you don't when there's nav buttons below the header. */
        hideBottomBorder?: boolean | undefined;

        /** Don't show the search icon */
        hideSearch?: boolean | undefined;

        /** Don't show the site's title (this is different than the page title)*/
        hideSiteTitle?: boolean | undefined;

        /** Called when the page's title is held down */
        onlongpress?: (() => void) | undefined;

        children?: Snippet | undefined;
    }

    let {
        hideWhenSmall = false,
        hideBottomBorder = false,
        hideSearch = false,
        hideSiteTitle = false,
        onlongpress,
        children,
    }: Props = $props();
</script>

<header class={{ 'bottom-border': !hideBottomBorder, 'hidden-sm': hideWhenSmall }}>
    <h1 class={{ 'long-press': onlongpress !== undefined }} {@attach onlongpress && longPress(onlongpress)}>
        {@render children?.()}
    </h1>

    <div>
        {#if !hideSiteTitle && !shareHost.isolated}
            <span class="hidden-xs">{siteTitle()}</span>
        {/if}
        {#if !hideSearch && !shareHost.isolated}
            <a class="hidden-xxs" href="/search?returnPath={encodeURIComponent(page.url.pathname)}" title="Search">
                <SearchIcon />
            </a>
        {/if}
    </div>
</header>

<style>
    header {
        display: flex;
        align-items: center;
        padding: var(--default-padding);
        padding-left: calc(var(--default-padding) * 2);
        background-color: var(--header-color);
        color: var(--default-text-color);
    }

    .bottom-border {
        border-bottom: var(--default-border);
    }

    h1 {
        font-size: 28px;
        min-height: 1.5em; /* for when there's no h1 text */
    }

    /* A held title would otherwise start a text selection, or open iOS's callout */
    .long-press {
        user-select: none;
        -webkit-touch-callout: none;
    }

    div {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 0.7em;
    }

    a {
        color: var(--default-text-color);
    }
</style>
