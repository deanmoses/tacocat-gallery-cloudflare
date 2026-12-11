<!--
  @component 
  
  Button to send the user to the login page
-->
<script lang="ts">
    import LoginIcon from '#lib/components/site/icons/LoginIcon.svelte';
    import { goToLogin } from '#lib/utils/login.ts';
    import AdminMenuItem from '../AdminMenuItem.svelte';
</script>

<AdminMenuItem onclick={goToLogin}>
    {#snippet icon()}<LoginIcon size="0.9em" />{/snippet}
    Login
</AdminMenuItem>
