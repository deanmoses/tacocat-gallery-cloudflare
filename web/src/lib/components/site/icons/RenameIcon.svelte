<!--
  @component 
  
  An icon representing the concept of "rename"
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size = '0.75em', title }: Props = $props();

    // A text field with a text cursor standing in it
    const d = 'M3 0h8v2h-3v16h3v2h-8v-2h3v-16h-3zM0 4h4v2h-2v8h2v2h-4zM10 4h14v12h-14v-2h12v-8h-12z';
    const viewBox = '0 0 24 20';
</script>

<Icon {d} {size} {title} {viewBox} />
