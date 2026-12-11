<!--
  @component
  
  On hover, display edit buttons if user is an admin
-->
<script lang="ts">
    import { sessionStore } from '#lib/stores/SessionStore.svelte.ts';
</script>

<!-- 
    Lazy / async / dynamic load this component.
    It's a hint to the bundling system that this code 
    can be put into a separate bundle, so that non-admins
    aren't forced to load it.
-->
{#if sessionStore.isAdmin}
    {#await import('./admin/toggle/AdminToggleInner.svelte') then { default: AdminToggleInner }}
        <AdminToggleInner />
    {/await}
{:else if sessionStore.hasBeenLoggedIn}
    {#await import('./admin/toggle/AdminLoginToggle.svelte') then { default: AdminLoginToggle }}
        <AdminLoginToggle />
    {/await}
{/if}
