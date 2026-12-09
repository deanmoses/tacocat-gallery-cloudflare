import { toast } from '@zerodevx/svelte-toast';
import { type MediaItemToUpload, UploadState } from '#lib/models/album.ts';
import { albumState, getUploadsForAlbum } from '../AlbumState.svelte';

import { albumLoadMachine } from '../AlbumLoadMachine.svelte';
import { findProcessedUploads } from '#lib/utils/uploadUtils.ts';
import { validateMediaBatch } from '#lib/utils/mediaValidation.ts';
import { announceUpload, fetchPresignedUrls, uploadToBucket } from '#lib/utils/mediaUpload.ts';
import {
    type PresignRequest,
    type PresignedUpload,
    deduplicateNames,
    extensionOf,
    isMediaPath,
    mediaPath,
    parentPathOf,
    sanitizeMediaName,
} from '@tacocat-gallery/shared';
import { isMediaFile, processingTimeout } from '#lib/utils/fileFormats.ts';
import { checkMediaErrors } from '#lib/utils/mediaErrors.ts';

/**
 * Media item upload state machine
 */
class UploadMachine {
    //
    // STATE TRANSITION METHODS
    // These mutate the store's state.
    //
    // Characteristics:
    //  - These are the ONLY way to update this store's state.
    //    These should be the only public methods on this store.
    //  - These ONLY update state.
    //    If they have to do any work, like making a server call, they invoke it in an
    //    event-like fire-and-forget fashion, meaning invoke async methods *without* await.
    //  - These are synchronous.
    //    They expectation is that they return near-instantly.
    //  - These return void.
    //    To read this store's state, use one of the public $derived() fields
    //

    uploadMediaItem(path: string, file: File, replace = false): void {
        void this.#uploadMediaItem(path, file, replace); // invoke async service in fire-and-forget fashion
    }

    uploadMediaItems(albumPath: string, mediaItemsToUpload: MediaItemToUpload[]): void {
        void this.#uploadMediaItems(albumPath, mediaItemsToUpload); // invoke async service in fire-and-forget fashion
    }

    #uploadEnqueued(path: string, file: File): void {
        albumState.uploads.push({ file, path, status: UploadState.UPLOAD_NOT_STARTED });
    }

    #uploadStarted(path: string): void {
        const upload = albumState.uploads.find((entry) => entry.path === path);
        if (!upload) {
            console.warn(`Upload not found for path: ${path}`);
            return;
        }
        upload.status = UploadState.UPLOADING;
    }

    #uploadProcessing(path: string, versionId: string): void {
        const upload = albumState.uploads.find((entry) => entry.path === path);
        if (!upload) {
            console.warn(`Upload not found for path: ${path}`);
            return;
        }
        upload.status = UploadState.PROCESSING;
        upload.versionId = versionId;
    }

    #uploadErrored(path: string, errorMessage: string): void {
        console.error(`Error uploading [${path}]: ${errorMessage}`);
        toast.push(`Error uploading [${path}]: ${errorMessage}`);
        this.#uploadComplete(path);
    }

    #uploadProcessingFailed(path: string, errorMessage: string): void {
        console.error(`Processing failed for ${path}: ${errorMessage}`);
        toast.push(`Processing failed for ${path}: ${errorMessage}`, {
            duration: 8000,
            pausable: true,
        });
        this.#uploadComplete(path);
    }

    #uploadSkipped(path: string, skipMessage: string): void {
        console.error(`Skipping upload [${path}]: ${skipMessage}`);
        toast.push(`Skipping upload [${path}]: ${skipMessage}`);
    }

    #uploadComplete(path: string): void {
        // remove upload from list
        albumState.uploads = albumState.uploads.filter((upload) => upload.path !== path);
    }

    //
    // SERVICE METHODS
    // These 'do work', like making a server call.
    //
    // Characteristics:
    //  - These are private, meant to only be called by STATE TRANSITION METHODS
    //  - These don't mutate state directly; rather, they call STATE TRANSITION METHODS to do it
    //  - These are generally async
    //  - These don't return values; they return void or Promise<void>
    //

    /**
     * Upload one media item, replacing the item at `path` when `replace` says so.
     *
     * @param path the media path the item will have
     * @param file A File object from browser's file picker
     */
    async #uploadMediaItem(path: string, file: File, replace: boolean): Promise<void> {
        try {
            const albumPath = parentPathOf(path);
            this.#uploadEnqueued(path, file);
            await this.#uploadSingleMediaItem(albumPath, { file, path, ...(replace && { replace }) });
            await this.#pollForProcessedMediaItems(albumPath);
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            this.#uploadErrored(path, msg);
        }
    }

    /** Upload a single media item after it's been enqueued */
    async #uploadSingleMediaItem(albumPath: string, mediaItemToUpload: MediaItemToUpload): Promise<void> {
        // Validate extension and path
        if (!isMediaFile(mediaItemToUpload.file.name)) {
            this.#uploadSkipped(mediaItemToUpload.path, `Invalid file type: [${mediaItemToUpload.file.name}]`);
            this.#uploadComplete(mediaItemToUpload.path);
            return;
        }
        if (!isMediaPath(mediaItemToUpload.path)) {
            this.#uploadSkipped(mediaItemToUpload.path, `Invalid media path: [${mediaItemToUpload.path}]`);
            this.#uploadComplete(mediaItemToUpload.path);
            return;
        }

        // Validate media content
        const validationResult = await validateMediaBatch([mediaItemToUpload]);
        if (validationResult.invalid.length > 0) {
            this.#uploadSkipped(mediaItemToUpload.path, 'Invalid or corrupted media file');
            this.#uploadComplete(mediaItemToUpload.path);
            return;
        }

        // Get presigned URL and upload
        const presignedResult = await fetchPresignedUrls(albumPath, [presignEntry(mediaItemToUpload)]);
        if (!presignedResult.success) {
            throw new Error(presignedResult.error);
        }
        const presigned = presignedResult.uploads[mediaItemToUpload.path];
        if (presigned === undefined) {
            throw new Error('No presigned URL for media item');
        }
        await this.#uploadMediaItemViaPresignedUrl(mediaItemToUpload, presigned);
    }

    async #uploadMediaItems(albumPath: string, mediaItemsToUpload: MediaItemToUpload[]): Promise<void> {
        // Narrowed as validation rejects items, so a failure cleans up only the ones still in play
        let itemsToUpload = mediaItemsToUpload;
        try {
            if (itemsToUpload.length === 0) throw new Error('No media to upload');

            // Validate file extensions and media paths
            itemsToUpload = itemsToUpload.filter((mediaItemToUpload) => {
                if (!isMediaFile(mediaItemToUpload.file.name)) {
                    this.#uploadSkipped(mediaItemToUpload.path, `Invalid file type: [${mediaItemToUpload.file.name}]`);
                    return false;
                }
                if (!isMediaPath(mediaItemToUpload.path)) {
                    this.#uploadSkipped(mediaItemToUpload.path, `Invalid media path: [${mediaItemToUpload.path}]`);
                    return false;
                }
                return true;
            });
            if (itemsToUpload.length === 0) return;

            // Validate media content (checks file size > 0 and that browser can load any browser-loadable media)
            const validationResult = await validateMediaBatch(itemsToUpload);
            for (const path of validationResult.invalid) {
                this.#uploadSkipped(path, 'Invalid or corrupted media file');
            }
            itemsToUpload = validationResult.valid;
            if (itemsToUpload.length === 0) return;

            // Get presigned URLs
            const presignedResult = await fetchPresignedUrls(albumPath, itemsToUpload.map(presignEntry));
            if (!presignedResult.success) {
                throw new Error(presignedResult.error);
            }
            const presignedUploads = presignedResult.uploads;

            // Enqueue uploads
            for (const mediaItemToUpload of itemsToUpload) {
                this.#uploadEnqueued(mediaItemToUpload.path, mediaItemToUpload.file);
            }

            const polling = this.#pollForProcessedMediaItems(albumPath);

            // Put every file to its URL in parallel
            const mediaUploads: Promise<void>[] = [];
            for (const mediaItemToUpload of itemsToUpload) {
                const presigned = presignedUploads[mediaItemToUpload.path];
                if (presigned === undefined) {
                    this.#uploadErrored(mediaItemToUpload.path, `No presigned URL for media`);
                    continue;
                }
                mediaUploads.push(this.#uploadMediaItemViaPresignedUrl(mediaItemToUpload, presigned));
            }
            await Promise.allSettled(mediaUploads);
            await polling;
        } catch (error) {
            // Clean up any uploads that were enqueued before the failure
            for (const mediaItemToUpload of itemsToUpload) {
                this.#uploadComplete(mediaItemToUpload.path);
            }
            toast.push(String(error));
        }
    }

    async #uploadMediaItemViaPresignedUrl(
        mediaItemToUpload: MediaItemToUpload,
        presigned: PresignedUpload,
    ): Promise<void> {
        this.#uploadStarted(mediaItemToUpload.path);
        const result = await uploadToBucket(mediaItemToUpload.file, presigned);
        if (!result.success) {
            this.#uploadErrored(mediaItemToUpload.path, result.error);
            return;
        }
        console.log(`Uploaded [${mediaItemToUpload.path}] as versionId [${presigned.versionId}]`);
        const announced = await announceUpload(presigned.versionId);
        if (!announced.success) {
            this.#uploadErrored(mediaItemToUpload.path, `uploaded, but processing did not start: ${announced.error}`);
            return;
        }
        this.#uploadProcessing(mediaItemToUpload.path, presigned.versionId);
    }

    /**
     * Poll the server while the files are still going up, so each item shows once the server has made it, not once the
     * slowest file of the drop has finished uploading. The server is asked only while some upload is processing.
     */
    async #pollForProcessedMediaItems(albumPath: string): Promise<void> {
        // A photo is usually an item a few seconds after its PUT, so the first checks come quickly, and the wait between
        // them grows so that a video's minutes of transcoding are not spent asking every half second.
        const FIRST_POLL_MS = 500;
        const MAX_POLL_MS = 3000;

        // Watch for as long as the slowest-processing file type takes, counted from when the last file is up, so a
        // long upload never runs the wait out
        const uploads = getUploadsForAlbum(albumPath);
        const maxTimeoutMs = Math.max(...uploads.map((upload) => processingTimeout(upload.file.name)));
        let deadline = Date.now() + maxTimeoutMs;

        let pollAttemptCount = 0;
        let pollDelayMs = FIRST_POLL_MS;
        for (;;) {
            await sleep(pollDelayMs);
            const pending = getUploadsForAlbum(albumPath);
            if (pending.length === 0) {
                console.log(`Media have been processed. Loop count: [${pollAttemptCount}]`);
                return;
            }
            if (pending.some((upload) => upload.status !== UploadState.PROCESSING)) {
                deadline = Date.now() + maxTimeoutMs;
            } else if (Date.now() >= deadline) {
                break;
            }
            if (pending.some((upload) => upload.status === UploadState.PROCESSING)) {
                pollDelayMs = Math.min(pollDelayMs * 1.25, MAX_POLL_MS);
                await this.#checkProcessed(albumPath);
                pollAttemptCount++;
            }
        }

        // Polling timed out with media still processing: clear them from UI and notify user
        for (const upload of getUploadsForAlbum(albumPath)) {
            this.#uploadComplete(upload.path);
        }
        toast.push('Some media are still processing. Refresh to see them when ready.');
    }

    async #checkProcessed(albumPath: string): Promise<void> {
        const uploads = getUploadsForAlbum(albumPath).filter((upload) => upload.status === UploadState.PROCESSING);
        try {
            // Check for processing errors (e.g., video transcoding failures)
            const errorResult = await checkMediaErrors(uploads.map((upload) => upload.path));
            if (errorResult.success && errorResult.errors) {
                for (const [path, errorMessage] of Object.entries(errorResult.errors)) {
                    this.#uploadProcessingFailed(path, errorMessage);
                }
            }

            // Check which uploads have completed successfully
            await albumLoadMachine.fetchFromServer(albumPath);
            const album = albumState.albums.get(albumPath)?.album;
            if (!album) throw new Error('album not loaded');

            const versions = new Set(album.media.map((media) => media.versionId));
            for (const path of findProcessedUploads(uploads, (versionId) => versions.has(versionId))) {
                this.#uploadComplete(path);
            }
        } catch (error) {
            console.error(`Error checking if media are processed`, error);
        }
    }
}
export const uploadMachine = new UploadMachine();

/** What the server is told about an upload: where it goes, what kind of file it is, and whether it replaces the item there */
function presignEntry(item: MediaItemToUpload): PresignRequest[number] {
    return { path: item.path, extension: extensionOf(item.file.name), ...(item.replace === true && { replace: true }) };
}

async function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

//
// Utils for working with machine
//

/**
 * The files with the path each will have in the album: its name sanitized, and where two files of the drop come out
 * the same, as my-photo.jpg and my_photo.heic do, the later ones suffixed `_2`, `_3` and so on.
 */
export function getSanitizedFiles(files: FileList | File[], albumPath: string): MediaItemToUpload[] {
    const fileList = [...files];
    const names = deduplicateNames(fileList.map((file) => sanitizeMediaName(file.name)));
    return fileList.map((file, index) => ({ file, path: mediaPath(albumPath, names[index] ?? '') }));
}
