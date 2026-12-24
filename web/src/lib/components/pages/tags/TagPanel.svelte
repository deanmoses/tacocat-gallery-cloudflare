<!--
  @component

  The tag editor's panel, beside the media items on a wide screen and a sheet over them on a phone: the album's tags, the
  field to add more, and undo
-->
<script lang="ts">
    import TagAddForm from './TagAddForm.svelte';
    import TagList from './TagList.svelte';
    import TagUndoStrip from './TagUndoStrip.svelte';
    import { TagLoadStatus, tagEditMachine } from '#lib/stores/admin/TagEditMachine.svelte.ts';
    import { tagVocabulary } from '#lib/utils/tagInput.ts';

    interface Props {
        /** The names of the album's media */
        names: readonly string[];
        /** The names of the selected media */
        selected: ReadonlySet<string>;
        /** On a phone, whether the sheet is up */
        open: boolean;
        /** The admin is waiting on the last save to leave the editor */
        leaving: boolean;
        onselect: (selected: Set<string>) => void;
    }

    let { names, selected, open, leaving, onselect }: Props = $props();

    let albumTags: string[] = $derived(
        [...new Set([...tagEditMachine.tags.values()].flat())].toSorted((first, second) => first.localeCompare(second)),
    );
    let vocabulary: string[] = $derived(tagVocabulary(tagEditMachine.galleryTags, albumTags));
    let disabled: boolean = $derived(selected.size === 0 || tagEditMachine.status !== TagLoadStatus.LOADED);

    function onadd(tags: string[]): void {
        tagEditMachine.addTags([...selected], tags);
    }
</script>

<aside class={{ open }} aria-label="Tags">
    <div class="panel-body">
        <TagList {albumTags} {names} {onselect} {selected} />
        <TagAddForm {disabled} {onadd} {vocabulary} />
    </div>
    <TagUndoStrip immediate={leaving} />
</aside>

<style>
    aside {
        flex: 0 0 300px;
        display: flex;
        flex-direction: column;
        min-height: 0;
        background-color: var(--header-color);
        border-left: var(--default-border);
        color: var(--default-text-color);
    }

    .panel-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 0.8em;
    }

    @media (width <= 700px) {
        /* Collapsed rather than hidden, so opening it does not rebuild it. */
        aside {
            flex: 0 0 auto;
            max-height: 0;
            border-left: none;
            border-top: var(--default-border);
            overflow: hidden;
        }

        .open {
            flex: 1;
            max-height: none;
        }
    }
</style>
