<!--
  @component

  One of an album's tags in the tag editor: a checkbox that gives it to, or takes it from, the selected media items, and a
  menu that selects media items by it
-->
<script lang="ts">
    import type { TagCoverage } from '#lib/utils/tagInput.ts';

    interface Props {
        tag: string;
        /** How many of the selected media items have the tag */
        coverage: TagCoverage;
        /** Nothing is selected, so there is nothing to give the tag to */
        disabled: boolean;
        /** How many of the album's media items have the tag, and how many lack it */
        withCount: number;
        withoutCount: number;
        /** Asks for the tag on every selected media item, or on none */
        ontoggle: (tag: string, on: boolean) => void;
        /** Asks to select the media items that have the tag, or those that lack it */
        onselectby: (tag: string, has: boolean) => void;
    }

    let { tag, coverage, disabled, withCount, withoutCount, ontoggle, onselectby }: Props = $props();

    const menuId = $props.id();

    function mediaItemCount(count: number): string {
        return count === 1 ? '1 photo' : `${count} photos`;
    }

    function toggle(): void {
        ontoggle(tag, coverage !== 'all');
    }

    function selectWith(): void {
        onselectby(tag, true);
    }

    function selectWithout(): void {
        onselectby(tag, false);
    }
</script>

<div class="tag-row">
    <label class={{ disabled }}>
        <input
            class={{ unselected: disabled }}
            checked={coverage === 'all'}
            {disabled}
            indeterminate={coverage === 'some'}
            onchange={toggle}
            type="checkbox"
        />
        <span class="name">{tag}</span>
    </label>
    <button aria-label="Select by {tag}" popovertarget={menuId} title="Select by this tag" type="button">⋯</button>
    <!-- A popover closes itself on a click elsewhere or Escape, and is placed against the button that opened it. -->
    <div id={menuId} class="menu" popover>
        <button onclick={selectWith} popovertarget={menuId} popovertargetaction="hide" type="button">
            Select {mediaItemCount(withCount)} with {tag}
        </button>
        <button
            disabled={withoutCount === 0}
            onclick={selectWithout}
            popovertarget={menuId}
            popovertargetaction="hide"
            type="button"
        >
            Select {mediaItemCount(withoutCount)} without {tag}
        </button>
    </div>
</div>

<style>
    .tag-row {
        display: flex;
        align-items: center;
        border-bottom: 1px solid #00000014;
    }

    label {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 0.5em;
        padding: 0.35em 0.2em;
        font-size: 0.85em;
        cursor: pointer;
    }

    label:hover {
        background: #0000000d;
    }

    .disabled {
        cursor: default;
    }

    .disabled:hover {
        background: none;
    }

    input {
        width: 18px;
        height: 18px;
        flex: none;
        cursor: inherit;
    }

    /* Hidden rather than removed, so the names don't shift when the first media item is selected. */
    .unselected {
        visibility: hidden;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .tag-row > button {
        border: none;
        background: none;
        padding: 0.2em 0.5em;
        cursor: pointer;
    }

    .menu {
        position-area: bottom span-left;
        position-try-fallbacks: flip-block;
        margin: 0;
        padding: 0.3em 0;
        border: var(--default-border);
        border-radius: 4px;
        background-color: var(--header-color);
        color: var(--default-text-color);
        box-shadow: 0 2px 8px #0000004d;
    }

    .menu:popover-open {
        display: flex;
        flex-direction: column;
    }

    .menu button {
        padding: 0.45em 1em;
        border: none;
        background: none;
        color: inherit;
        font: inherit;
        font-size: 0.85em;
        text-align: left;
        white-space: nowrap;
        cursor: pointer;
    }

    .menu button:disabled {
        opacity: 0.45;
        cursor: default;
    }

    .menu button:hover:enabled {
        background: #0000000d;
    }
</style>
