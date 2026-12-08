<!--
  @component

  A play button with a semi-transparent circular backdrop (YouTube-style)
-->
<script lang="ts">
    import PlayIcon from './PlayIcon.svelte';

    interface Props {
        size?: string | undefined;
    }

    let { size = '3em' }: Props = $props();
</script>

<div style:width={size} style:height={size} class="play-button">
    <PlayIcon size="47%" />
</div>

<style>
    .play-button {
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        background: rgb(0 0 0 / 40%);
        color: #ffffff;
    }

    /* A triangle centred by its bounds looks off-centre to the left, its weight being at its base */
    .play-button :global(svg) {
        margin-left: 7%;
    }
</style>
