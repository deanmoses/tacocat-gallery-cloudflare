<!--
  @component

  Controls for editing albums
-->
<script lang="ts">
    import { draftMachine } from '#lib/stores/admin/DraftMachine.svelte.ts';
    import BaseEditControls from './BaseEditControls.svelte';

    interface Props {
        /** Whether album is published or not */
        published?: boolean | undefined;

        /** Show the summary field.  Should only be shown on day albums, not year albums */
        showSummary?: boolean | undefined;

        summary?: string | undefined;
    }

    let { published = false, showSummary = false, summary = '' }: Props = $props();

    function onSummaryChange(event: Event & { currentTarget: EventTarget & HTMLInputElement }): void {
        if (event.target) draftMachine.setSummary(event.currentTarget.value);
    }

    function onPublishedChange(event: Event & { currentTarget: EventTarget & HTMLInputElement }): void {
        if (event.target) draftMachine.setPublished(event.currentTarget.checked);
    }
</script>

<BaseEditControls>
    {#snippet secondRow()}
        {#if showSummary}
            <div class="summary">
                <input
                    name="text"
                    aria-label="Summary"
                    oninput={onSummaryChange}
                    placeholder="Summary"
                    type="text"
                    value={summary}
                />
            </div>
        {/if}
        <div>
            <label>
                <input name="check" checked={published} onchange={onPublishedChange} type="checkbox" /> published
            </label>
        </div>
    {/snippet}
</BaseEditControls>

<style>
    @media (width <= 576px) {
        label {
            display: flex;
            align-items: center;
            gap: 0.4em;
            min-height: 40px;
        }

        label input {
            width: 20px;
            height: 20px;
        }

        .summary {
            flex: 1;
            min-width: 0;
        }

        .summary input {
            width: 100%;
            min-height: 40px;
        }
    }
</style>
