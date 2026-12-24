<!--
  @component

  The tag editor's field for typing tags to give the selected media items, suggesting the gallery's tags as they are typed
-->
<script lang="ts">
    import { completeTagInput, parseTagInput, suggestTags } from '#lib/utils/tagInput.ts';

    interface Props {
        /** Nothing is selected, so there is nothing to give a tag to */
        disabled: boolean;
        /** Every tag to suggest, the likeliest first */
        vocabulary: readonly string[];
        onadd: (tags: string[]) => void;
    }

    let { disabled, vocabulary, onadd }: Props = $props();

    let input: string = $state('');
    let field: HTMLInputElement | undefined = $state();
    let suggestions: string[] = $derived(suggestTags(input, vocabulary));

    function onsubmit(event: SubmitEvent): void {
        event.preventDefault();
        const tags = parseTagInput(input);
        if (tags.length === 0 || disabled) return;
        onadd(tags);
        input = '';
    }

    function complete(event: MouseEvent & { currentTarget: HTMLButtonElement }): void {
        input = completeTagInput(input, event.currentTarget.value);
        field?.focus();
    }
</script>

<form {onsubmit}>
    <label class={{ dimmed: disabled }} for="tag-input">Add tags to selected</label>
    <div class="field">
        <input
            bind:this={field}
            id="tag-input"
            autocapitalize="off"
            autocomplete="off"
            {disabled}
            placeholder="tag1; tag2; tag3"
            type="text"
            bind:value={input}
        />
        <button {disabled} type="submit">Add</button>
    </div>
    {#if suggestions.length > 0}
        <div class="suggestions">
            {#each suggestions as suggestion (suggestion)}
                <button onclick={complete} type="button" value={suggestion}>{suggestion}</button>
            {/each}
        </div>
    {/if}
</form>

<style>
    form {
        margin-top: 1.2em;
    }

    form:first-child {
        margin-top: 0;
    }

    label {
        display: block;
        font-size: 0.85em;
        margin-bottom: 0.2em;
    }

    /* Matches the greyed-out field it labels. */
    .dimmed {
        opacity: 0.5;
    }

    .field {
        display: flex;
        gap: 0.3em;
    }

    input {
        flex: 1;
        min-width: 0;
        font-size: 16px; /* below 16px iOS zooms the page on focus */
    }

    .suggestions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3em;
        margin-top: 0.3em;
        font-size: 0.85em;
    }
</style>
