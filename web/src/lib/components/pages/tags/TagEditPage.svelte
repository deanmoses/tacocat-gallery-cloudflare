<!--
  @component

  Page to tag a day album's media items: select some, then give them tags or take tags from them
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { mediaKey } from '@tacocat-gallery/shared';
    import TagEditBar from './TagEditBar.svelte';
    import TagGrid from './TagGrid.svelte';
    import TagPanel from './TagPanel.svelte';
    import type { Album, Media } from '#lib/models/GalleryItemInterfaces.ts';
    import { tagEditMachine } from '#lib/stores/admin/TagEditMachine.svelte.ts';

    interface Props {
        album: Album;
    }

    let { album }: Props = $props();

    let path: string = $derived(album.path);
    let year: string = $derived(path.split('/', 2)[1] ?? 'current');
    /** The album's media, each with the name its tags are kept under */
    let mediaItems: { name: string; media: Media }[] = $derived(
        album.media.flatMap((media) => {
            const name = mediaKey(media.path)?.itemName;
            return name === undefined ? [] : [{ name, media }];
        }),
    );
    let names: string[] = $derived(mediaItems.map((item) => item.name));
    let held: ReadonlySet<string> = $derived(new Set(names));
    // Replaced whole on every change, never altered, so that a child can tell a new selection by its identity
    let picked: ReadonlySet<string> = $state.raw(new Set());
    // Without what the album no longer holds, as after a delete on another device
    let selected: ReadonlySet<string> = $derived(picked.isSubsetOf(held) ? picked : picked.intersection(held));
    let sheetOpen: boolean = $state(false);
    let leaving: boolean = $state(false);

    $effect(() => {
        tagEditMachine.open(path);
    });

    // Leaving waits for the changes still on their way to be saved
    $effect(() => {
        if (leaving && !tagEditMachine.saving) void goto(path);
    });

    function onselect(next: ReadonlySet<string>): void {
        picked = next;
    }

    function onback(event: MouseEvent): void {
        event.preventDefault();
        leaving = true;
    }

    function selectAll(): void {
        picked = new Set(names);
    }

    function selectNone(): void {
        picked = new Set();
    }

    function selectUntagged(): void {
        picked = new Set(names.filter((name) => (tagEditMachine.tags.get(name)?.length ?? 0) === 0));
    }

    /** On a phone the open sheet hides the media items, and a selection made from it is what the admin wants to see */
    function onselectFromPanel(next: Set<string>): void {
        picked = next;
        sheetOpen = false;
    }

    function toggleSheet(): void {
        sheetOpen = !sheetOpen;
    }

    function onbeforeunload(event: BeforeUnloadEvent): void {
        if (tagEditMachine.saving) event.preventDefault();
    }

    function onkeydown(event: KeyboardEvent): void {
        // In the field the keys edit its text; a checkbox has no use for them, and keeps focus after a click.
        if (event.target instanceof HTMLInputElement && event.target.type !== 'checkbox') return;
        const command = event.metaKey || event.ctrlKey;
        if (command && event.key === 'a') {
            event.preventDefault();
            selectAll();
        } else if (command && event.key === 'z' && !event.shiftKey) {
            event.preventDefault();
            tagEditMachine.undo();
        } else if (event.key === 'Escape' && document.querySelector(':popover-open') === null) {
            // With a menu open the key closes it, and the selection it was opened over stays.
            selectNone();
        }
    }
</script>

<svelte:window {onbeforeunload} {onkeydown} />

<svelte:head>
    <title>Tags • {album.title}</title>
</svelte:head>

<div class="shell site-container" data-year={year}>
    <TagEditBar
        backHref={path}
        count={selected.size}
        onall={selectAll}
        {onback}
        onnone={selectNone}
        onuntagged={selectUntagged}
        {sheetOpen}
    />
    <div class={['body', { 'sheet-open': sheetOpen }]}>
        <div class="media-items">
            <TagGrid {mediaItems} {onselect} {selected} />
        </div>
        <TagPanel {leaving} {names} onselect={onselectFromPanel} open={sheetOpen} {selected} />
        <div class="sheet-bar">
            <button aria-expanded={sheetOpen} onclick={toggleSheet} type="button">
                {sheetOpen ? 'Close Tags' : 'Tags'}
                <span class={['caret', { open: sheetOpen }]} aria-hidden="true">▾</span>
            </button>
        </div>
    </div>
</div>

<style>
    .shell {
        height: 100vh;
        height: 100dvh;
        display: flex;
        flex-direction: column;
        background-color: var(--body-color);
    }

    .body {
        flex: 1;
        min-height: 0;
        display: flex;
    }

    .media-items {
        flex: 1;
        min-width: 0;
        min-height: 0;
        display: flex;
    }

    /* A phone's bar under its thumb, for the tag sheet. */
    .sheet-bar {
        display: none;
        padding: 0.5em;
        background-color: rgb(65 64 64);
    }

    .sheet-bar button {
        flex: 1;
        touch-action: manipulation;
    }

    /* One glyph flipped, since ▴ and ▾ come out at different sizes in some fonts. */
    .caret {
        display: inline-block;
        transform: rotate(180deg);
    }

    .caret.open {
        transform: none;
    }

    @media (width <= 700px) {
        .body {
            flex-direction: column;
        }

        .sheet-bar {
            display: flex;
        }

        /* Collapsed rather than removed, so the grid keeps its scroll position. */
        .sheet-open .media-items {
            flex: 0 0 0;
            overflow: hidden;
        }
    }
</style>
