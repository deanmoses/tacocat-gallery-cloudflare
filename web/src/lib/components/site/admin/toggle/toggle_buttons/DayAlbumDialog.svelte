<!--
  @component

  Dialog to choose a day album's date in a year from a month and a day, with the days that already have an album greyed
  out. It answers the chosen album's path, and only one that is free.
-->
<script lang="ts">
    import Dialog from '../../Dialog.svelte';
    import CancelIcon from '#lib/components/site/icons/CancelIcon.svelte';
    import SaveIcon from '#lib/components/site/icons/SaveIcon.svelte';
    import { albumLoadMachine } from '#lib/stores/AlbumLoadMachine.svelte.ts';
    import { albumState } from '#lib/stores/AlbumState.svelte.ts';
    import {
        dayName,
        dayOptions,
        daysInMonth,
        initialDay,
        monthAndDay,
        monthOptions,
        takenDays,
    } from '#lib/utils/dayPicker.ts';
    import { albumKey, albumPath } from '@tacocat-gallery/shared';

    interface Props {
        title: string;
        yearPath: string;
        /** The name, `06-15`, of the album being moved, which the pickers open on and which stays free to pick */
        currentName?: string | undefined;
        onChoose: (newAlbumPath: string) => void;
    }

    let { title, yearPath, currentName, onChoose }: Props = $props();
    let dialog: { show: () => void; close: () => void } | undefined = $state();
    let month = $state(1);
    let day = $state(1);
    let errorMsg: string | undefined = $state();

    const months = monthOptions();
    let year = $derived(Number(albumKey(yearPath)?.itemName));
    let taken: ReadonlySet<string> = $derived.by(() => {
        const names = takenDays(albumState.albums.get(yearPath)?.album);
        if (currentName !== undefined) names.delete(currentName);
        return names;
    });
    let days = $derived(dayOptions(year, month, taken));
    let chosen = $derived(dayName(month, day));
    let chosenIsTaken = $derived(taken.has(chosen));

    export function show(): void {
        // A day album can be opened without its year having loaded; the days grey out once it has
        albumLoadMachine.fetch(yearPath, false);
        ({ month, day } = currentName === undefined ? initialDay(year, taken, new Date()) : monthAndDay(currentName));
        errorMsg = undefined;
        dialog?.show();
    }

    function onMonthChange(event: Event & { currentTarget: HTMLSelectElement }): void {
        month = Number(event.currentTarget.value);
        day = Math.min(day, daysInMonth(year, month));
        errorMsg = undefined;
    }

    function onDayChange(event: Event & { currentTarget: HTMLSelectElement }): void {
        day = Number(event.currentTarget.value);
        errorMsg = undefined;
    }

    async function onSubmit(event: Event): Promise<void> {
        event.preventDefault();
        if (chosenIsTaken) return;
        if (chosen !== currentName) {
            // Another admin may have made the album since the year loaded
            const path = albumPath(yearPath, chosen);
            if (await albumLoadMachine.albumExists(path)) {
                errorMsg = 'already exists';
                return;
            }
            onChoose(path);
        }
        dialog?.close();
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
            // Arrow keys change the selects, so they must not also navigate to the prev/next album
            case 'ArrowLeft':
            case 'ArrowRight':
            case 'ArrowUp':
            case 'ArrowDown':
                event.stopPropagation();
        }
    }
</script>

<Dialog bind:this={dialog} error={chosenIsTaken ? 'already exists' : errorMsg} focusTitle {onkeydown} {title}>
    {#snippet content()}
        <div class="fields">
            <select aria-label="Month" onchange={onMonthChange} value={month}>
                {#each months as option (option.month)}
                    <option value={option.month}>{option.label}</option>
                {/each}
            </select>
            <select aria-label="Day" onchange={onDayChange} value={day}>
                {#each days as option (option.day)}
                    <option disabled={option.taken} value={option.day}>{option.day}</option>
                {/each}
            </select>
        </div>
    {/snippet}
    {#snippet buttons()}
        <button onclick={onCancelButtonClick} type="button"><CancelIcon /> Cancel</button>
        <button disabled={chosenIsTaken} onclick={onSubmit} type="button"><SaveIcon /> Confirm</button>
    {/snippet}
</Dialog>

<style>
    .fields {
        display: flex;
        gap: 0.5em;
    }

    select:first-child {
        flex: 1;
    }
</style>
