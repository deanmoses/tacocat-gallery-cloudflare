<!--
  @component 
  
  Page that displays blank search input
-->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import { goto } from '$app/navigation';
    import SiteLayout from '#lib/components/site/SiteLayout.svelte';
    import ReturnIcon from '#lib/components/site/icons/ReturnIcon.svelte';
    import { localSearchUrl } from '#lib/utils/config.ts';

    interface Props {
        searchTerms?: string | undefined;
        returnPath: string;
        title?: string | undefined;
        children?: Snippet | undefined;
    }

    let { searchTerms = $bindable(''), returnPath, title = '', children }: Props = $props();

    let searchInput: HTMLInputElement | undefined = $state();

    let pageTitle = $derived(pageTitleFor(searchTerms, title));
    let disabled = $derived(searchTerms.length < 3);

    function pageTitleFor(terms: string, fallback: string): string {
        if (terms !== '') return `Search for ${terms}`;
        return fallback === '' ? 'Search The Moses Family' : fallback;
    }

    function autofocus(formInput: HTMLInputElement): void {
        formInput.focus();
    }

    function onInput(): void {
        searchTerms = searchInput?.value ?? '';
    }

    function onSubmit(event: Event): void {
        event.preventDefault();
        const terms = searchInput?.value;
        if (terms === undefined || terms === '') return;
        const oldestYear = toInt(inputValue('oldestYear'));
        const newestYear = toInt(inputValue('newestYear'));
        const oldestFirst = inputChecked('oldestFirst');
        void goto(localSearchUrl({ terms, oldestYear, newestYear, oldestFirst }, returnPath));
    }

    /** The year and order controls belong to the results page, which renders them as this page's children */
    function inputValue(id: string): string | null {
        const input = document.getElementById(id);
        return input instanceof HTMLInputElement ? input.value : null;
    }

    function inputChecked(id: string): boolean {
        const input = document.getElementById(id);
        return input instanceof HTMLInputElement && input.checked;
    }

    function toInt(value: string | null): number | undefined {
        return value === null || value === '' ? undefined : Math.trunc(Number(value));
    }
</script>

<svelte:head>
    <title>{pageTitle}</title>
</svelte:head>

<SiteLayout hideFooter>
    <header>
        <a href={returnPath}><ReturnIcon title="Back" /></a>
        <form onsubmit={onSubmit}>
            <input
                bind:this={searchInput}
                name="searchTerms"
                {@attach autofocus}
                autocapitalize="off"
                oninput={onInput}
                placeholder="search"
                type="text"
                value={searchTerms}
            />
            <button {disabled} type="submit"> Search </button>
        </form>
    </header>
    {@render children?.()}
</SiteLayout>

<style>
    header {
        display: flex;
        align-items: center;
        padding: var(--default-padding);
        padding-left: calc(var(--default-padding) * 2);
        background-color: var(--header-color);
    }

    a {
        color: var(--default-text-color);
        font-size: 28px;
        min-height: 1.5em; /* for when there's no h1 text */
    }

    form {
        margin-left: auto;
    }

    input {
        width: 15em;
    }

    button {
        background-color: var(--button-color);
    }
</style>
