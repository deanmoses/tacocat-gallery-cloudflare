<!--
  @component 
  
  An icon of four dots in a diamond, representing the admin's menu
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size = '1em', title }: Props = $props();

    const d =
        'M12 2a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM5 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM19 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 16a3 3 0 1 0 0 6a3 3 0 1 0 0-6z';
    const viewBox = '2 2 20 20';
</script>

<Icon {d} {size} {title} {viewBox} />
