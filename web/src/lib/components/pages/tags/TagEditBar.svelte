<!--
  @component

  The bar across the top of the tag editor: the way back to the album, how many media items are selected, and shortcuts to
  select all, none or the untagged
-->
<script lang="ts">
    import EditControlsLayout from '#lib/components/site/admin/edit_controls/EditControlsLayout.svelte';
    import ReturnIcon from '#lib/components/site/icons/ReturnIcon.svelte';

    interface Props {
        /** How many media items are selected */
        count: number;
        /** The album to go back to */
        backHref: string;
        /** On a phone the tag sheet covers the media items, which the bar's controls would then act on unseen */
        sheetOpen: boolean;
        onback: (event: MouseEvent) => void;
        onall: () => void;
        onnone: () => void;
        onuntagged: () => void;
    }

    let { count, backHref, sheetOpen, onback, onall, onnone, onuntagged }: Props = $props();
</script>

<div class={{ 'sheet-open': sheetOpen }}>
    <EditControlsLayout>
        {#snippet leftControls()}
            <a class="back" href={backHref} onclick={onback}><ReturnIcon title="Back to the album" /></a>
        {/snippet}

        {#snippet rightControls()}
            <span class="selection">
                {#if count === 0}
                    <span class="hidden-xs">Nothing selected. Click or drag across items, or select</span>
                    <span class="visible-xs">Select</span>
                {:else}
                    <span class="hidden-xs">{count} selected. Select</span>
                    <span class="visible-xs">{count} selected ·</span>
                {/if}
                <button onclick={onall} type="button">All</button> ·
                <button onclick={onnone} type="button">None</button> ·
                <button onclick={onuntagged} type="button">Untagged</button>
            </span>
        {/snippet}
    </EditControlsLayout>
</div>

<style>
    .back {
        display: flex;
        color: inherit;
        font-size: 28px;
    }

    .selection {
        text-align: right;
    }

    button {
        padding: 0;
        border: none;
        background: none;
        color: #9cc8ff;
        text-decoration: underline;
        cursor: pointer;
    }

    @media (width <= 700px) {
        /* Over the sheet, it reads as the way back to the media items rather than to the album. */
        .sheet-open .back {
            visibility: hidden;
        }

        /* With the grid out of sight, the sheet's checkboxes would be the only sign of what these selected. */
        .sheet-open button {
            pointer-events: none;
            color: inherit;
            text-decoration: none;
            opacity: 0.5;
        }
    }
</style>
