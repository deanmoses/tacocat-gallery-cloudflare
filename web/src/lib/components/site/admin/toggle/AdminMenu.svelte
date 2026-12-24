<!--
  @component

  Where an admin's buttons live: a round button in the bottom-right corner that opens them as a list, and for a
  pointer, a strip that shows while the top-left corner is hovered
-->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import AdminMenuIcon from '../../icons/AdminMenuIcon.svelte';
    import CancelIcon from '../../icons/CancelIcon.svelte';
    import { setAdminMenuContext } from './adminMenuContext.ts';

    interface Props {
        children?: Snippet | undefined;
    }

    let { children }: Props = $props();
    let open: boolean = $state(false);
    let opener: HTMLButtonElement | undefined = $state();

    setAdminMenuContext({
        get asList() {
            return open;
        },
    });

    /**
     * Any tap but the opener's own closes the list: one on a button in it has done its work, one outside it is a
     * dismissal. The opener's tap is known by the event's path, since by now it has swapped the icon that was tapped
     * out of the document.
     */
    function onWindowClick(event: MouseEvent): void {
        if (opener !== undefined && event.composedPath().includes(opener)) return;
        open = false;
    }

    function onOpenerClick(): void {
        open = !open;
    }

    function onWindowKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape') open = false;
    }
</script>

<svelte:window onclick={onWindowClick} onkeydown={onWindowKeydown} />

<div class={['admin-menu', { open }]}>
    <!-- Takes the tap that dismisses the list, so it does not also open the photo beneath it -->
    <div class="backdrop"></div>
    <div class="corner"></div>
    <nav>
        {@render children?.()}
    </nav>
    <button
        bind:this={opener}
        class="opener"
        aria-expanded={open}
        aria-label={open ? 'Close admin menu' : 'Admin menu'}
        onclick={onOpenerClick}
        type="button"
    >
        {#if open}<CancelIcon size="0.7em" />{:else}<AdminMenuIcon />{/if}
    </button>
</div>

<style>
    .admin-menu {
        position: fixed;

        /* Above the page, and a stacking context that keeps the backdrop beneath the list */
        --opener-size: 52px;

        z-index: 10;
        inset: auto calc(24px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) auto;
    }

    .opener {
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--opener-size);
        height: var(--opener-size);
        padding: 0;
        border: 1px solid #000000;
        border-radius: 50%;
        background-color: rgb(65 64 64);
        box-shadow: 0 2px 8px rgb(0 0 0 / 40%);
        color: rgb(211 211 211);
        font-size: 26px;
        cursor: pointer;
        touch-action: manipulation;
    }

    .backdrop,
    nav {
        display: none;
    }

    .open .backdrop {
        display: block;
        position: fixed;
        z-index: -1;
        inset: 0;
        background-color: rgb(0 0 0 / 25%);
    }

    .open nav {
        display: flex;
        position: absolute;
        right: 0;
        bottom: calc(var(--opener-size) + 10px);
        flex-direction: column;
        align-items: stretch;
        overflow: hidden;
        width: max-content;
        min-width: 250px;
        border-radius: 16px;
        background-color: rgb(48 48 50);
        box-shadow: 0 6px 24px rgb(0 0 0 / 45%);
        animation: fade-in 150ms;
    }

    @media (hover: hover) {
        /* With a pointer, the top-left corner of the screen also shows the buttons, as a strip, while it is hovered */
        .corner {
            position: fixed;
            top: 0;
            left: 0;
            width: 8em;
            height: 4em;
        }

        .admin-menu:not(.open) nav:hover,
        .admin-menu:not(.open) .corner:hover ~ nav {
            display: flex;
            position: fixed;
            top: 0;
            left: 0;
            align-items: center;
            gap: 1em;
            padding: 0.5em;
            border-bottom: 1px solid #000000;
            border-bottom-right-radius: 8px;
            background-color: rgb(65 64 64);
            color: rgb(211 211 211);
            animation: fade-in 1400ms;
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
</style>
