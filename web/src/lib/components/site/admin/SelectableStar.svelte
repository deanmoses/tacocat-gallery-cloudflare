<!--
  @component 
  
  Star that allows for selection.  Meant to be used in a thumbnail
-->
<script lang="ts">
    import EmptyStarIcon from '../icons/EmptyStarIcon.svelte';
    import StarIcon from '../icons/StarIcon.svelte';
    import TransitionStarIcon from '../icons/TransitionStarIcon.svelte';

    interface Props {
        path: string;
        albumThumbPath: string | undefined;
        onSelected?: ((path: string) => void) | undefined;
    }

    let { path, albumThumbPath, onSelected }: Props = $props();

    let selected: boolean = $derived(path === albumThumbPath);

    let selecting: boolean = $state(false);
    let previouslySelected: boolean | undefined = $state();
    // A change to `selected`, in either direction, is the store answering the click, so the transition ends
    $effect(() => {
        if (selected === previouslySelected) return;
        previouslySelected = selected;
        selecting = false;
    });

    function onStarClick(): void {
        selecting = true;
        if (onSelected) {
            onSelected(path);
        }
    }
</script>

{#if selected}
    <div class="selected"><StarIcon size="2em" /></div>
{:else}
    <button
        class={selecting ? 'selecting' : 'not-selected'}
        aria-label="Set as album thumbnail"
        onclick={onStarClick}
        type="button"
    >
        {#if selecting}<TransitionStarIcon />{:else}<EmptyStarIcon />{/if}
    </button>
{/if}

<style>
    div,
    button {
        display: flex;
        position: absolute;
        top: 10px;
        left: 10px;
    }

    button {
        padding: 0;
        border: 0;
        background: none;
        font-size: inherit;
        line-height: 0;
        cursor: pointer;
    }

    .selected,
    .selecting {
        color: #ffff00;
    }

    /* Faded rather than removed, so a keyboard can still reach it; the edit page shows it when its thumbnail is hovered */
    .not-selected {
        color: #ffffff;
        opacity: 0;
    }

    .not-selected:hover {
        color: #ffff00;
    }

    .not-selected:focus-visible {
        opacity: 1;
    }

    /* A touch screen has no hover to show the star by, and a finger needs more to hit than the glyph */
    @media (hover: none) {
        button {
            top: 0;
            left: 0;
            min-width: 44px;
            min-height: 44px;
            padding: 10px;
        }

        .not-selected {
            opacity: 1;

            /* The size of the chosen photo's star */
            font-size: 2em;
            filter: drop-shadow(0 1px 2px rgb(0 0 0 / 80%));
        }
    }
</style>
