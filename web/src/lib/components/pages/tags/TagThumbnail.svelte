<!--
  @component

  A media item in the tag editor's grid: whether it is selected, and how many tags it has
-->
<script lang="ts">
    import type { Media } from '#lib/models/GalleryItemInterfaces.ts';
    import { thumbnailSrcset, thumbnailUrl } from '#lib/utils/config.ts';

    interface Props {
        media: Media;
        /** Its place in the grid, which the selection gestures know it by */
        index: number;
        selected: boolean;
        /** Undefined until the album's tags have been read */
        tags: readonly string[] | undefined;
    }

    let { media, index, selected, tags }: Props = $props();

    let info = $derived(media.thumbnailUrlInfo);
</script>

<div class={['thumb', { selected }]} aria-label={media.title} aria-selected={selected} data-index={index} role="option">
    {#if info}
        <img
            alt=""
            decoding="async"
            draggable="false"
            loading="lazy"
            src={thumbnailUrl(info.imagePath, info.versionId, info.crop)}
            srcset={thumbnailSrcset(info.imagePath, info.versionId, info.crop)}
        />
    {/if}
    {#if selected}<span class="check">✓</span>{/if}
    {#if tags}
        <span class="badge" aria-label="{tags.length} tags">{tags.length}</span>
        {#if tags.length > 0}
            <ul class="tag-list">
                {#each tags as tag (tag)}<li>{tag}</li>{/each}
            </ul>
        {/if}
    {/if}
</div>

<style>
    .thumb {
        position: relative;
        aspect-ratio: 1;
        border-radius: 3px;
        overflow: hidden;
        background: #00000022;
        outline: 4px solid transparent;
        outline-offset: -4px;
    }

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0.4;
        pointer-events: none;
    }

    .selected {
        outline-color: #2a6fc9;
    }

    .selected img {
        opacity: 0.8;
    }

    .check {
        position: absolute;
        top: 6px;
        left: 6px;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: #2a6fc9;
        color: #ffffff;
        font-size: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid #ffffff;
    }

    .badge {
        position: absolute;
        right: 5px;
        bottom: 5px;
        padding: 0 0.45em;
        border-radius: 999px;
        background: #000000aa;
        color: #ffffff;
        font-size: 12px;
        line-height: 1.6;
    }

    /* Inside the thumbnail, which clips what overflows it. */
    .tag-list {
        display: none;
        position: absolute;
        right: 5px;
        bottom: 30px;
        max-width: calc(100% - 10px);
        max-height: calc(100% - 40px);
        overflow: hidden;
        margin: 0;
        padding: 0.3em 0.6em;
        list-style: none;
        border-radius: 6px;
        background: #000000d9;
        color: #ffffff;
        font-size: 13px;
        line-height: 1.5;
        pointer-events: none;
    }

    .badge:hover + .tag-list {
        display: block;
    }
</style>
