<!--
  @component

  One of the admin menu's buttons, which draws itself as a row of the list or as a button of the strip
-->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { adminMenuContext } from './adminMenuContext.ts';

    interface Props {
        icon?: Snippet | undefined;
        /** The label */
        children?: Snippet | undefined;
        disabled?: boolean | undefined;
        /** Alt text */
        title?: string | undefined;
        onclick?: ((event: MouseEvent) => void) | undefined;
        /** Destroys something, which the list sets apart */
        danger?: boolean | undefined;
    }

    let { icon, children, disabled = false, title, onclick, danger = false }: Props = $props();
    const menu = adminMenuContext();
</script>

<button class={{ 'as-list': menu.asList, danger }} {disabled} {onclick} {title} type="button">
    <span class="icon">{@render icon?.()}</span>{@render children?.()}
</button>

<style>
    button {
        display: flex;
        align-items: center;
        gap: 0.3em;
    }

    .icon {
        display: contents;
    }

    .as-list {
        gap: 16px;
        min-height: 58px;
        padding: 0 22px;
        border: none;
        border-radius: 0;
        background: none;
        color: rgb(240 240 240);
        font-size: 20px;
        text-align: left;
        cursor: pointer;
        touch-action: manipulation;
    }

    /* A line above every row but the first. Other elements sit between the rows, so it is any earlier button. */
    :global(button) ~ .as-list {
        border-top: 1px solid rgb(255 255 255 / 10%);
    }

    .as-list.danger {
        color: rgb(255 105 97);
    }

    :global(button) ~ .as-list.danger {
        border-top: 6px solid rgb(0 0 0 / 30%);
    }

    .as-list:active {
        background-color: rgb(255 255 255 / 12%);
    }

    @media (hover: hover) {
        .as-list:hover:enabled {
            background-color: rgb(255 255 255 / 12%);
        }
    }

    .as-list:disabled {
        opacity: 0.4;
        cursor: default;
    }

    /* Every icon in a column of one width, whatever its glyph's shape, and larger than in the strip */
    .as-list .icon {
        display: flex;
        flex: 0 0 26px;
        justify-content: center;
        font-size: 1.4em;
    }
</style>
