<!--
  @component
  
  Show big version of an image
-->
<script lang="ts">
    import type { Image } from '#lib/models/GalleryItemInterfaces.ts';

    interface Props {
        image: Image;
    }

    let { image }: Props = $props();
</script>

<!-- 
	When navigating between images quickly, Svelte wasn't destroying the previous
	image fast enough: you'd briefly see the old image with the new text.  
	Wrapping the image in a #key block seems to make this problem go away.
-->
{#key image.path}
    <a aria-label="View full-size image: {image.title}" href={image.originalUrl}>
        <img
            style:--detail-width="{image.detailWidth}px"
            style:--detail-height="{image.detailHeight}px"
            style:--detail-aspect={image.detailWidth / image.detailHeight}
            style:max-height="{image.detailHeight}px"
            style:aspect-ratio="{image.detailWidth} / {image.detailHeight}"
            alt={image.title}
            decoding="async"
            draggable="false"
            fetchpriority="high"
            loading="eager"
            src={image.detailUrl}
        />
    </a>
{/key}

<style>
    img {
        /*
            Never wider than the image itself, nor wider than what fits in the height the layout offers. The width is
            what is capped, since capping the height of an image as wide as its column would letterbox it. Where the
            layout offers no height, the second term is the image's own width.
        */
        max-width: min(var(--detail-width), var(--media-fit-height, var(--detail-height)) * var(--detail-aspect));
        object-fit: contain;
        width: 100%;
        height: 100%;
        color: transparent; /* Hide alt text while image loads */
        background-color: #f0f0f0;
    }
</style>
