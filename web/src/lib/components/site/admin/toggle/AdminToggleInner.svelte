<!--
  @component
  
  The buttons an admin gets: into edit mode, delete, etc
-->
<script lang="ts">
    import AdminMenu from './AdminMenu.svelte';
    import EditButton from './toggle_buttons/EditButton.svelte';
    import CropButton from './toggle_buttons/CropButton.svelte';
    import RenameDayAlbumButton from './toggle_buttons/RenameDayAlbumButton.svelte';
    import RenameMediaButton from './toggle_buttons/RenameMediaButton.svelte';
    import ShareLinkButton from './toggle_buttons/ShareLinkButton.svelte';
    import ReorderButton from './toggle_buttons/ReorderButton.svelte';
    import TagButton from './toggle_buttons/TagButton.svelte';
    import NewYearAlbumButton from './toggle_buttons/NewYearAlbumButton.svelte';
    import NewDayAlbumButton from './toggle_buttons/NewDayAlbumButton.svelte';
    import UploadMediaItemButton from './toggle_buttons/UploadMediaItemButton.svelte';
    import UploadMediaItemsButton from './toggle_buttons/UploadMediaItemsButton.svelte';
    import SetYearThumbnailButton from './toggle_buttons/SetYearThumbnailButton.svelte';
    import DeleteAlbumButton from './toggle_buttons/DeleteAlbumButton.svelte';
    import DeleteMediaButton from './toggle_buttons/DeleteMediaButton.svelte';
</script>

<AdminMenu>
    <EditButton />
    <CropButton />
    <RenameMediaButton />
    <RenameDayAlbumButton />
    <ReorderButton />
    <TagButton />
    <NewYearAlbumButton />
    <NewDayAlbumButton />
    <UploadMediaItemsButton />
    <UploadMediaItemButton />
    <SetYearThumbnailButton />
    <ShareLinkButton />
    <DeleteAlbumButton />
    <DeleteMediaButton />
</AdminMenu>
