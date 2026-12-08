<!--
  @component 
  
  An icon representing the concept of "create" or "add"
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size = '0.75em', title }: Props = $props();

    const d = 'M10 1.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8zm5 9.4h-4v4H9v-4H5V9h4V5h2v4h4v2z';
    const viewBox = '1.6 1.6 16.8 16.8';
</script>

<Icon {d} {size} {title} {viewBox} />
