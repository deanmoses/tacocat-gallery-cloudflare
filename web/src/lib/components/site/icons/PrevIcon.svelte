<!--
  @component 
  
  An icon representing the concept of "prev"
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size, title }: Props = $props();

    const d = 'M749 198L397 551l352 353-197 198L0 550 552 0z';
    const viewBox = '0 0 749 1102';
</script>

<Icon {d} {size} {title} {viewBox} />
