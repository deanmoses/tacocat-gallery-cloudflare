<!--
  @component 
  
  Base component for all SVG icons
-->
<script lang="ts">
    interface Props {
        /** The length of the glyph's longer side */
        size?: string | undefined;
        /** Accessible title for screen readers */
        title?: string | undefined;
        /** SVG path data */
        d: string;
        /** The bounds of the glyph `d` draws, with no space around it */
        viewBox: string;
    }

    let { size = '1em', title, d, viewBox }: Props = $props();

    let hasTitle: boolean = $derived(title !== undefined && title !== '');

    let [glyphWidth = 1, glyphHeight = 1] = $derived(viewBox.split(' ').slice(2).map(Number));
    let width: string = $derived(
        glyphWidth >= glyphHeight ? size : `${size} * ${glyphHeight === 0 ? 1 : glyphWidth / glyphHeight}`,
    );
    let height: string = $derived(
        glyphHeight >= glyphWidth ? size : `${size} * ${glyphWidth === 0 ? 1 : glyphHeight / glyphWidth}`,
    );
</script>

<!--
  In a line of text the glyph's middle sits at the middle of a capital letter, about 0.35em above the baseline, whatever
  its height. A flex row ignores vertical-align and centres the box itself, which puts it at the same place.
-->
<svg
    style:width="calc({width})"
    style:height="calc({height})"
    style:vertical-align="calc(0.35em - ({height}) / 2)"
    aria-hidden={!hasTitle || undefined}
    {viewBox}
>
    {#if hasTitle}<title>{title}</title>{/if}
    <path {d} />
</svg>

<style>
    svg {
        display: inline;
        flex-shrink: 0;
    }

    path {
        fill: currentcolor;
    }
</style>
