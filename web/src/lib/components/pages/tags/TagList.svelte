<!--
  @component

  The tags of an album's media items in the tag editor, each showing how many of the selected media items have it
-->
<script lang="ts">
    import TagRow from './TagRow.svelte';
    import { tagEditMachine } from '#lib/stores/admin/TagEditMachine.svelte.ts';
    import { tagCoverage } from '#lib/utils/tagInput.ts';

    interface Props {
        /** Every tag any media item of the album has, in the order to list them */
        albumTags: readonly string[];
        /** The names of the album's media */
        names: readonly string[];
        /** The names of the selected media */
        selected: ReadonlySet<string>;
        onselect: (selected: Set<string>) => void;
    }

    let { albumTags, names, selected, onselect }: Props = $props();

    let chosen: string[] = $derived([...selected]);

    function has(name: string, tag: string): boolean {
        return tagEditMachine.tags.get(name)?.includes(tag) ?? false;
    }

    function ontoggle(tag: string, on: boolean): void {
        if (on) tagEditMachine.addTags(chosen, [tag]);
        else tagEditMachine.removeTag(chosen, tag);
    }

    function onselectby(tag: string, wanted: boolean): void {
        onselect(new Set(names.filter((name) => has(name, tag) === wanted)));
    }
</script>

{#if albumTags.length > 0}
    <div class="tag-rows">
        {#each albumTags as tag (tag)}
            {const withTag = $derived(names.filter((name) => has(name, tag)).length)}
            <TagRow
                coverage={tagCoverage(chosen.filter((name) => has(name, tag)).length, chosen.length)}
                disabled={chosen.length === 0}
                {onselectby}
                {ontoggle}
                {tag}
                withCount={withTag}
                withoutCount={names.length - withTag}
            />
        {/each}
    </div>
{/if}

<style>
    .tag-rows {
        display: flex;
        flex-direction: column;
    }
</style>
