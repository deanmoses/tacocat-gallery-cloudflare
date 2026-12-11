<!--
  @component 
  
  Button to send the user to the login page
-->
<script lang="ts">
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import LoginIcon from '#lib/components/site/icons/LoginIcon.svelte';
    import AdminMenuItem from '../AdminMenuItem.svelte';

    function onclick(): void {
        void goto(`/login?returnPath=${encodeURIComponent(page.url.pathname + page.url.search)}`);
    }
</script>

<AdminMenuItem {onclick}>
    {#snippet icon()}<LoginIcon size="0.9em" />{/snippet}
    Login
</AdminMenuItem>
