<!--
  @component

  The foot of the tag editor's panel: that a change is saving, or the last change saved and a button to undo it
-->
<script lang="ts">
    import { tagEditMachine } from '#lib/stores/admin/TagEditMachine.svelte.ts';

    interface Props {
        /** Say a save is under way as soon as one is, as when the admin is waiting on it to leave */
        immediate: boolean;
    }

    let { immediate }: Props = $props();

    /** A save quicker than this goes unremarked, so the strip does not flicker on every change */
    const SLOW_AFTER_MS = 500;

    let saving: boolean = $derived(tagEditMachine.saving);
    let label: string | undefined = $derived(tagEditMachine.savedLabel);
    let slow: boolean = $state(false);
    let showSaving: boolean = $derived(saving && (slow || immediate));

    $effect((): (() => void) => {
        const timer = saving
            ? setTimeout(() => {
                  slow = true;
              }, SLOW_AFTER_MS)
            : undefined;
        return () => {
            clearTimeout(timer);
            slow = false;
        };
    });

    function undo(): void {
        tagEditMachine.undo();
    }
</script>

<div class="strip">
    <span role="status">{showSaving ? '🔄 saving...' : label}</span>
    <!-- Appears with the message it undoes, once that change has saved. -->
    {#if !showSaving && label !== undefined && tagEditMachine.canUndo}
        <button onclick={undo} type="button">Undo</button>
    {/if}
</div>

<style>
    .strip {
        display: flex;
        align-items: center;
        gap: 0.5em;
        min-height: 3.25em; /* keeps its height when the Undo button is hidden */
        padding: 0.5em 0.8em;
        border-top: 1px solid #00000033;
        font-size: 0.85em;
    }

    span {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
