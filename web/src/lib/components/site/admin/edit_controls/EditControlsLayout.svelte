<!--
  @component

  The layout for the image and album editing controls
-->
<script lang="ts">
    import type { Snippet } from 'svelte';

    interface Props {
        leftControls?: Snippet | undefined;
        status?: Snippet | undefined;
        /** Controls that sit between the left and the right ones, and on a phone take a row of their own beneath them */
        secondRow?: Snippet | undefined;
        rightControls?: Snippet | undefined;
        /** On a phone, keep the bar at the top of the screen as the page scrolls */
        pinOnPhone?: boolean | undefined;
    }

    let { leftControls, status, secondRow, rightControls, pinOnPhone = false }: Props = $props();
    let barHeight: number = $state(0);
</script>

{#if pinOnPhone}
    <!-- Holds the place of the bar while it is pinned, which takes it out of the page -->
    <div style:height="{barHeight}px" class="spacer"></div>
{/if}
<div class={['editing-controls-container', { 'pin-on-phone': pinOnPhone }]} bind:offsetHeight={barHeight}>
    <div class="editing-controls">
        <div class="left">
            {@render leftControls?.()}
            <div>
                {@render status?.()}
            </div>
        </div>
        {#if secondRow}
            <div class="second-row">
                {@render secondRow()}
            </div>
        {/if}
        {@render rightControls?.()}
    </div>
</div>

<style>
    .editing-controls-container {
        background-color: rgb(65 64 64);
        border-bottom: 1px solid #000000;
    }

    .editing-controls {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 1em;
        padding: 0.5em;
        color: rgb(211 211 211);
        animation: fade-in 600ms;
    }

    @keyframes fade-in {
        0% {
            opacity: 0;
        }

        100% {
            opacity: 1;
        }
    }

    .left {
        margin-right: auto;
        display: flex;
        align-items: center;
        gap: 1em;
    }

    /* On a wide screen its controls are part of the one row */
    .second-row {
        display: contents;
    }

    .spacer {
        display: none;
    }

    @media (width <= 576px) {
        .editing-controls {
            flex-wrap: wrap;
            gap: 0.5em 1em;
        }

        .second-row {
            display: flex;
            order: 1;
            flex-basis: 100%;
            align-items: center;
            gap: 1em;
        }

        .spacer {
            display: block;
        }

        .pin-on-phone {
            position: fixed;
            z-index: 5;
            top: 0;
            right: 0;
            left: 0;
            padding-top: env(safe-area-inset-top);
        }
    }
</style>
