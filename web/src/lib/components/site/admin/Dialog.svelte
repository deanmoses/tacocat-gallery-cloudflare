<!--
  @component 
  
  Base dialog component that other components extend
-->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { portal } from '#lib/attachments/portal.ts';

    interface Props {
        title?: string | undefined;
        content?: Snippet | undefined;
        /** Shown under the content, in line with the text of a field there */
        error?: string | undefined;
        buttons?: Snippet | undefined;
        onkeydown?: ((event: KeyboardEvent) => void) | undefined;
        /**
         * Focus the title rather than the first control when the dialog opens. On a phone, focusing a select opens its
         * picker over the dialog.
         */
        focusTitle?: boolean | undefined;
    }

    let { title, content, error, buttons, onkeydown, focusTitle = false }: Props = $props();
    const titleId = $props.id();
    let dialog: HTMLDialogElement | undefined = $state();

    export function show(): void {
        dialog?.showModal();
    }

    export function close(): void {
        dialog?.close();
    }

    /** Close dialog when user clicks outside it */
    function onClick(event: MouseEvent): void {
        if (dialog === undefined || event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const clickIsOutsideDialog =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;
        if (clickIsOutsideDialog) {
            dialog.close();
        }
    }
</script>

<div {@attach portal}>
    <!-- Keys are heard on the dialog, so that they reach the handler while the title has focus -->
    <dialog
        bind:this={dialog}
        aria-labelledby={title === undefined ? undefined : titleId}
        onclick={onClick}
        {onkeydown}
    >
        <form method="dialog">
            <div class="content">
                <!-- A dialog opens focused on the first thing in it that can take focus, which this makes the title -->
                {#if title !== undefined && focusTitle}
                    <h2 id={titleId} tabindex="-1">{title}</h2>
                {:else if title !== undefined}
                    <h2 id={titleId}>{title}</h2>
                {/if}
                {@render content?.()}
                {#if error}<div class="error">{error}</div>{/if}
            </div>
            <menu>
                {@render buttons?.()}
            </menu>
        </form>
    </dialog>
</div>

<style>
    /* Dim the page as the admin menu does, rather than paint over it */
    dialog::backdrop {
        background-color: rgb(0 0 0 / 35%);
        backdrop-filter: blur(3px);
    }

    /* The admin menu's dark panel, which is where every dialog is opened from */
    dialog {
        /* How far a field's text sits in from its edge, which a message under the field lines up with */
        --field-inset: 13px;

        border: none;
        border-radius: 16px;
        padding: 1.25em;
        background-color: rgb(48 48 50);
        box-shadow: 0 6px 24px rgb(0 0 0 / 45%);
        color: rgb(240 240 240);
        font-family: inherit;
        animation: fade-in 150ms ease-out;

        /* The reset zeroes every margin, the browser's centring of a modal among them */
        margin: auto;
        width: max-content;
        min-width: min(20em, 100vw - 2em);
        max-width: calc(100vw - 2em);
    }

    /* A phone's keyboard covers the bottom of the page without shrinking it, so a centred dialog would lose its buttons */
    @media (width <= 576px) {
        dialog {
            margin-top: calc(env(safe-area-inset-top) + 3em);
        }
    }

    @keyframes fade-in {
        0% {
            opacity: 0;
        }

        100% {
            opacity: 1;
        }
    }

    .content {
        line-height: 1.4;
    }

    h2 {
        outline: none;
        margin-bottom: 0.75em;
        font-size: 20px;
        font-weight: 700;
    }

    .error {
        margin-top: 0.5em;
        padding-left: calc(var(--field-inset) + 1px);
        color: rgb(255 105 97);
    }

    .content :global(:is(input, select)) {
        min-height: 44px;
        padding: 0 var(--field-inset);
        border: 1px solid rgb(255 255 255 / 15%);
        border-radius: 10px;
        background-color: rgb(30 30 32);
        color: inherit;
        font: inherit;
        font-size: 18px;
    }

    .content :global(select) {
        appearance: none;
        padding-right: 2.2em;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%23a0a0a0' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 0.8em center;
        cursor: pointer;
    }

    .content :global(:is(input, select):focus-visible) {
        outline: 2px solid rgb(90 160 230);
        outline-offset: 1px;
    }

    menu {
        display: flex;
        gap: 0.75em;
        margin-top: 1.25em;
        padding: 0;
    }

    menu :global(button) {
        display: flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        gap: 0.4em;
        min-height: 44px;
        padding: 0 1em;
        border: 1px solid rgb(255 255 255 / 15%);
        border-radius: 10px;
        background-color: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
        touch-action: manipulation;
    }

    /* The last button is the one the dialog is for */
    menu :global(button:last-child) {
        border-color: transparent;
        background-color: rgb(51 122 183);
        color: #ffffff;
        font-weight: 700;
    }

    menu :global(button:active:enabled) {
        filter: brightness(1.2);
    }

    @media (hover: hover) {
        menu :global(button:hover:enabled) {
            filter: brightness(1.2);
        }
    }

    menu :global(button:disabled) {
        opacity: 0.4;
        cursor: default;
    }
</style>
