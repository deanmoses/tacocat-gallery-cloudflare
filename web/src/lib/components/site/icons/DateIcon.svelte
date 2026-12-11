<!--
  @component

  An icon representing the concept of "change the date"
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size = '0.85em', title }: Props = $props();

    // A calendar page with a pencil across its lower right corner, which is cut away to leave a gap around the pencil.
    const d =
        'M0 2h15v4H0zM3 0h2v3H3zM10 0h2v3h-2zM0 6h2v11H0zM0 15h10l-2 2H0zM13 6h2v4l-2 2zM4 8h2v2H4zM8 8h2v2H8zM4 11h2v2H4zM18.5 8.5l2 2-1 1-2-2zM17 10l2 2-6.5 6.5-3 1 1-3z';
    const viewBox = '0 0 20.5 19.5';
</script>

<Icon {d} {size} {title} {viewBox} />
