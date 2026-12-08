<!--
  @component 
  
  An icon meant to represent a transition between an unselected star to a selected star
-->
<script lang="ts">
    import EmptyStarIcon from './EmptyStarIcon.svelte';
</script>

<span><EmptyStarIcon /></span>

<style>
    span {
        display: flex;
        animation: grow 1400ms;
    }

    @keyframes grow {
        0% {
            font-size: 1em;
        }

        100% {
            font-size: 2em;
        }
    }
</style>
