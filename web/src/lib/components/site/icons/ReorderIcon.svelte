<!--
  @component 
  
  An icon representing the concept of "reorder"
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size = '0.9em', title }: Props = $props();

    const d = 'M4 6v9H1.5L6 20l4.5-5H8V6zm10-6L9.5 5H12v9h4V5h2.5z';
    const viewBox = '1.5 0 17 20';
</script>

<Icon {d} {size} {title} {viewBox} />
