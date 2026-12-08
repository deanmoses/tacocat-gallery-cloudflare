<!--
  @component 
  
  A hollow outline (not filled-in) of a star
-->
<script lang="ts">
    import Icon from './Icon.svelte';

    interface Props {
        size?: string | undefined;
        title?: string | undefined;
    }

    let { size, title }: Props = $props();

    const d =
        'M454 372L585 19q7-19 17.5-19T620 19l129 353h421q21 0 24 8.5t-14 20.5L838 650l130 401q7 20-.5 25.5T943 1070L600 824l-342 247q-17 12-24.5 6.5t-.5-25.5l130-400L16 401q-17-12-14-20.5t23-8.5h429zm70 100H284l197 142-74 226 193-139 195 140-74-229 192-140H679l-78-211z';
    const viewBox = '1.55 0 1192.9 1079.23';
</script>

<Icon {d} {size} {title} {viewBox} />
