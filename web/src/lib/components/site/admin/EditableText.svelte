<!--
  @component 
  
  Make the passed-in plain text (not HTML) editable
-->
<script lang="ts">
    import { draftMachine } from '#lib/stores/admin/DraftMachine.svelte.ts';

    interface Props {
        /** The text content to be made editable */
        textContent?: string | undefined;
    }

    let { textContent = '' }: Props = $props();

    let div: HTMLDivElement | undefined = $state();

    function onInput(): void {
        if (div === undefined) return;
        let editedText = div.innerText;
        // I'm having a problem with a /n being added at some point where I'm
        // then not able to remove it.  This is a blunt intstrument, but maybe
        // converting any whitespace to a regular space and then trimming it all.
        editedText = editedText.replaceAll(/\s/gv, ' ');
        editedText = editedText.trim();
        draftMachine.setTitle(editedText);
    }
</script>

<div bind:this={div} contenteditable oninput={onInput}>{textContent}</div>

<style>
    [contenteditable] {
        min-width: 10em; /* make edit surface visible even when there's no text in it */
    }
</style>
