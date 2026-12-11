<!--
  @component 
  
  Dialog to get a text input from user, such as a new album name 
-->
<script lang="ts">
    import Dialog from '../../Dialog.svelte';
    import CancelIcon from '#lib/components/site/icons/CancelIcon.svelte';
    import SaveIcon from '#lib/components/site/icons/SaveIcon.svelte';

    interface Props {
        title: string;
        initialValue: string;
        extension?: string | undefined;
        /** The keyboard a phone shows for the field */
        inputmode?: 'text' | 'numeric' | undefined;
        sanitizor: (n: string) => string;
        validator: (n: string) => Promise<string | undefined>;
        onNewValue: (n: string) => void;
    }

    let { title, initialValue, extension = '', inputmode = 'text', sanitizor, validator, onNewValue }: Props = $props();
    let dialog: { show: () => void; close: () => void } | undefined = $state();
    let textfield: HTMLInputElement | undefined = $state();
    let errorMsg: string | undefined = $state();

    export function show(): void {
        dialog?.show();
    }

    function onTextChange(): void {
        if (textfield === undefined) return;
        if (textfield.value) {
            textfield.value = sanitizor(textfield.value);
        }
    }

    async function onSubmit(event: Event): Promise<void> {
        event.preventDefault();
        if (textfield === undefined || textfield.value === '') return;
        const validationErrorMsg = await validator(textfield.value);
        if (validationErrorMsg !== undefined) {
            errorMsg = validationErrorMsg;
            return;
        }
        dialog?.close();
        onNewValue(textfield.value);
    }

    function onCancelButtonClick(): void {
        dialog?.close();
    }

    function onkeydown(event: KeyboardEvent): void {
        switch (event.key) {
            case 'Enter':
                event.preventDefault();
                void onSubmit(event);
                break;
            // Prevent arrow keys from navigating to the prev/next photo or parent album
            case 'ArrowLeft':
            case 'ArrowRight':
            case 'ArrowUp':
                event.stopPropagation();
        }
    }
</script>

<Dialog bind:this={dialog} error={errorMsg} {onkeydown} {title}>
    {#snippet content()}
        <div class="field">
            <!-- A name, not a credential: keeps password managers from offering to fill it -->
            <input
                bind:this={textfield}
                name="text"
                aria-label={title}
                autocomplete="off"
                data-1p-ignore
                {inputmode}
                oninput={onTextChange}
                required
                type="text"
                value={initialValue}
            />{extension}
        </div>
    {/snippet}
    {#snippet buttons()}
        <button onclick={onCancelButtonClick} type="button"><CancelIcon /> Cancel</button>
        <button onclick={onSubmit} type="button"><SaveIcon /> Confirm</button>
    {/snippet}
</Dialog>

<style>
    .field {
        display: flex;
        align-items: center;
        gap: 0.2em;
    }

    input {
        flex: 1;
        min-width: 0;
    }
</style>
