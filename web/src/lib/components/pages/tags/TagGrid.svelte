<!--
  @component

  The tag editor's grid of an album's media items, which are selected by clicking, tapping and dragging across them
-->
<script lang="ts">
    import { fromAction } from 'svelte/attachments';
    import TagThumbnail from './TagThumbnail.svelte';
    import { selectable } from '#lib/attachments/selectable.ts';
    import type { Media } from '#lib/models/GalleryItemInterfaces.ts';
    import { tagEditMachine } from '#lib/stores/admin/TagEditMachine.svelte.ts';
    import type { Rect } from '#lib/utils/selectionMaths.ts';

    interface Props {
        /** The album's media, each with the name its tags are kept under */
        mediaItems: readonly { name: string; media: Media }[];
        /** The names of the selected media */
        selected: ReadonlySet<string>;
        onselect: (selected: Set<string>) => void;
    }

    let { mediaItems, selected, onselect }: Props = $props();

    let selectedIndexes: Set<number> = $derived(
        new Set(mediaItems.flatMap(({ name }, index) => (selected.has(name) ? index : []))),
    );
    let rectangle: Rect | undefined = $state();

    function onselectIndexes(indexes: Set<number>): void {
        onselect(new Set([...indexes].flatMap((index) => mediaItems[index]?.name ?? [])));
    }

    function onrectangle(dragged: Rect | undefined): void {
        rectangle = dragged;
    }
</script>

<div
    class="grid"
    {@attach fromAction(selectable, () => ({ selected: selectedIndexes, onselect: onselectIndexes, onrectangle }))}
    aria-label="Photos to tag"
    aria-multiselectable="true"
    role="listbox"
    tabindex="-1"
>
    {#each mediaItems as { name, media }, index (media.path)}
        <TagThumbnail {index} {media} selected={selected.has(name)} tags={tagEditMachine.tags.get(name)} />
    {/each}
    {#if rectangle}
        <div
            style:height="{rectangle.height}px"
            style:left="{rectangle.x}px"
            style:top="{rectangle.y}px"
            style:width="{rectangle.width}px"
            class="rectangle"
        ></div>
    {/if}
</div>

<style>
    .grid {
        --thumb: 150px;

        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
        position: relative;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(var(--thumb), 1fr));
        grid-auto-rows: max-content;
        align-content: start;
        gap: 6px;
        padding: 8px;
        user-select: none;
        -webkit-touch-callout: none;
        outline: none;
    }

    .rectangle {
        position: absolute;
        border: 1px solid #2a6fc9;
        background: #2a6fc933;
        pointer-events: none;
    }

    /* The size the album page draws, where there is room for more than two across beside the panel. */
    @media (width >= 1024px) {
        .grid {
            --thumb: var(--thumbnail-width);

            grid-template-columns: repeat(auto-fill, var(--thumb));
        }
    }

    @media (width <= 700px) {
        .grid {
            --thumb: 85px;

            padding: 4px;
            gap: 4px;
        }
    }
</style>
