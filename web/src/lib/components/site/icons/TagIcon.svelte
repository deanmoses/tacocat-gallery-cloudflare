<!--
  @component

  An icon representing the concept of "tag"
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size = '0.9em', title }: Props = $props();

    // Turned 45° so its point is up and to the left, as tags are drawn, rather than pointing left like a back arrow.
    // The hole is drawn the other way round from the tag, so it is cut out of it.
    const d = 'M.707.707 9.899 0l9.9 9.899-9.9 9.9L0 9.899zm6.45 4.95a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0z';
    const viewBox = '0 0 19.799 19.799';
</script>

<Icon {d} {size} {title} {viewBox} />
