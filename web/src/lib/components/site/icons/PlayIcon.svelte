<!--
  @component

  A play button icon (triangle pointing right)
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size, title }: Props = $props();

    const d = 'M17 8 Q17 0 25 4 L97 50 L25 96 Q17 100 17 92 Z';
    const viewBox = '17 2.67 80 94.67';
</script>

<Icon {d} {size} {title} {viewBox} />
