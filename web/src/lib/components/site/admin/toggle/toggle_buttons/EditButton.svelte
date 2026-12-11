<!--
  @component 
  
  Button to go into edit mode for an album or image
-->
<script lang="ts">
    import { page } from '$app/state';
    import EditIcon from '#lib/components/site/icons/EditIcon.svelte';
    import { editModeMachine } from '#lib/stores/admin/EditModeMachine.svelte.ts';
    import AdminMenuItem from '../AdminMenuItem.svelte';

    let path: string = $derived(page.url.pathname);
    let show: boolean = $derived(path !== '/'); // Show this button everywhere but root

    function onEditButtonClick(): void {
        editModeMachine.turnOnEditMode();
    }
</script>

{#if show}
    <AdminMenuItem onclick={onEditButtonClick}>
        {#snippet icon()}<EditIcon />{/snippet}
        Edit
    </AdminMenuItem>
{/if}
