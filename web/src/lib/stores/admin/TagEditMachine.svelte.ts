import { toast } from '@zerodevx/svelte-toast';
import { SvelteMap } from 'svelte/reactivity';
import { API, type GalleryTags, parseAlbumTags, parseGalleryTags, parseTagsChanged } from '@tacocat-gallery/shared';
import { callApi, failureMessage } from '#lib/utils/adminApi.ts';

export const TagLoadStatus = {
    LOADING: 'LOADING',
    LOADED: 'LOADED',
    ERROR_LOADING: 'ERROR_LOADING',
} as const;
export type TagLoadStatus = (typeof TagLoadStatus)[keyof typeof TagLoadStatus];

/** One tag given to, or taken from, some of an album's media: what a single request to the server says */
interface Step {
    albumPath: string;
    kind: 'add' | 'remove';
    tag: string;
    /** The media this page saw lacking the tag, or having it, which is what the step asks the server to change */
    media: readonly string[];
    /**
     * The media the server said the step changed, once it has: fewer than the step asked for when someone else has
     * tagged those media items since they were read. Undoing the step reverses these and no others.
     */
    changed?: readonly string[];
}

/** Something the admin did, as the undo strip describes it, and the steps that did it */
interface Change {
    label: string;
    steps: Step[];
}

/** A step waiting to be sent, or its reversal */
interface Queued {
    step: Step;
    reverse: boolean;
}

function opposite(kind: Step['kind']): Step['kind'] {
    return kind === 'add' ? 'remove' : 'add';
}

function mediaItemCount(count: number): string {
    return count === 1 ? '1 item' : `${count} items`;
}

/**
 * The tags of one day album's media while an admin edits them. A change shows at once and is saved behind it, one
 * request at a time in the order made, so an add then a remove cannot arrive reversed.
 */
class TagEditMachine {
    #albumPath: string | undefined = $state();
    #status: TagLoadStatus = $state(TagLoadStatus.LOADING);
    readonly #tags = new SvelteMap<string, readonly string[]>();
    #galleryTags: GalleryTags = $state.raw([]);
    #queue: Queued[] = [];
    /** How many times changes have been queued, by which a read of the tags knows of one made since it was asked for */
    #edits = 0;
    #saving: boolean = $state(false);
    /** Whether tags read while a save was under way were set aside, to be read again once it lands */
    #reloadWhenSaved = false;
    // Raw, since a step is written to when its save lands, and nothing reads inside a change reactively.
    #undoStack: readonly Change[] = $state.raw([]);
    #savedLabel: string | undefined = $state();

    status: TagLoadStatus = $derived(this.#status);
    /** Each media item's tags, by its name */
    tags: ReadonlyMap<string, readonly string[]> = $derived(this.#tags);
    /** Every tag in the gallery with how many media items carry it */
    galleryTags: GalleryTags = $derived(this.#galleryTags);
    /** Whether a change is yet to reach the server */
    saving: boolean = $derived(this.#saving);
    canUndo: boolean = $derived(this.#undoStack.length > 0);
    /** The last change whose save has landed, which is the one Undo would undo */
    savedLabel: string | undefined = $derived(this.#savedLabel);

    //
    // STATE TRANSITION METHODS
    // These mutate the store's state.
    //
    // Characteristics:
    //  - These are the ONLY way to update this store's state.
    //    The public ones are the store's surface. The private ones are what the public ones share, and what a
    //    SERVICE METHOD calls when its work is done.
    //  - These ONLY update state.
    //    If they have to do any work, like making a server call, they invoke it in an
    //    event-like fire-and-forget fashion, meaning invoke async methods *without* await.
    //  - These are synchronous.
    //    The expectation is that they return near-instantly.
    //  - These return void.
    //    To read this store's state, use one of the public $derived() fields
    //

    /** Starts editing the tags of the day album at `albumPath`, reading them, and the gallery's for suggestions */
    open(albumPath: string): void {
        this.#albumPath = albumPath;
        this.#status = TagLoadStatus.LOADING;
        this.#tags.clear();
        this.#undoStack = [];
        this.#savedLabel = undefined;
        this.#reloadWhenSaved = false;
        void this.#loadTags(albumPath, this.#edits);
        void this.#loadGalleryTags();
    }

    /** Gives `tags` to each of `media` that lacks them */
    addTags(media: readonly string[], tags: readonly string[]): void {
        this.#change(
            `Added ${tags.join(', ')} to ${mediaItemCount(media.length)}`,
            tags.map((tag) => this.#step('add', tag, media)),
        );
    }

    /** Takes `tag` from each of `media` that has it */
    removeTag(media: readonly string[], tag: string): void {
        this.#change(`Removed ${tag} from ${mediaItemCount(media.length)}`, [this.#step('remove', tag, media)]);
    }

    /** Reverses the last change, on the media it changed and no others */
    undo(): void {
        const last = this.#undoStack.at(-1);
        if (last === undefined) return;
        this.#undoStack = this.#undoStack.slice(0, -1);
        const steps = last.steps.toReversed();
        for (const step of steps) this.#show(opposite(step.kind), step.tag, this.#changedBy(step));
        this.#enqueue(steps.map((step) => ({ step, reverse: true })));
    }

    #change(label: string, steps: Step[]): void {
        const effective = steps.filter((step) => step.media.length > 0);
        if (effective.length === 0) return;
        this.#undoStack = [...this.#undoStack, { label, steps: effective }];
        for (const step of effective) this.#show(step.kind, step.tag, step.media);
        this.#enqueue(effective.map((step) => ({ step, reverse: false })));
    }

    /** The step that would give or take `tag`, on those of `media` it would change */
    #step(kind: Step['kind'], tag: string, media: readonly string[]): Step {
        const has = (name: string): boolean => this.#tags.get(name)?.includes(tag) ?? false;
        return {
            albumPath: this.#albumPath ?? '',
            kind,
            tag,
            media: media.filter((name) => has(name) === (kind === 'remove')),
        };
    }

    /** Shows a tag given to or taken from `media` at once, ahead of its save */
    #show(kind: Step['kind'], tag: string, media: readonly string[]): void {
        for (const name of media) {
            const others = (this.#tags.get(name) ?? []).filter((each) => each !== tag);
            this.#tags.set(name, kind === 'add' ? [...others, tag] : others);
        }
    }

    #enqueue(queued: Queued[]): void {
        this.#queue.push(...queued);
        this.#edits += 1;
        if (this.#saving) return;
        this.#saving = true;
        void this.#send();
    }

    /** What undoing `step` reverses: what the server changed, or until it has answered, what the step asked for */
    #changedBy(step: Step): readonly string[] {
        return step.changed ?? step.media;
    }

    #stepSaved(step: Step, changed: readonly string[]): void {
        step.changed = changed;
    }

    #allSaved(): void {
        this.#saving = false;
        this.#savedLabel = this.#undoStack.at(-1)?.label;
        if (this.#reloadWhenSaved) this.#reload();
    }

    /** What the page shows may no longer be what is saved, so the unsent changes are dropped and the tags read again */
    #saveFailed(albumPath: string, errorMessage: string): void {
        console.error(`Error saving tags of album [${albumPath}]: ${errorMessage}`);
        toast.push(`Error saving tags: ${errorMessage}`);
        this.#queue = [];
        this.#saving = false;
        this.#undoStack = [];
        this.#savedLabel = undefined;
        this.#reload();
    }

    #reload(): void {
        this.#reloadWhenSaved = false;
        if (this.#albumPath !== undefined) void this.#loadTags(this.#albumPath, this.#edits);
    }

    /** `edits` is how many times changes had been queued when the tags were asked for */
    #tagsLoaded(albumPath: string, tags: Record<string, string[]>, edits: number): void {
        if (albumPath !== this.#albumPath) return;
        // Read before a change still on its way, or one made and saved since, these would undo it on the page
        if (this.#saving) {
            this.#reloadWhenSaved = true;
            return;
        }
        if (edits !== this.#edits) {
            this.#reload();
            return;
        }
        this.#tags.clear();
        for (const [name, list] of Object.entries(tags)) this.#tags.set(name, list);
        this.#status = TagLoadStatus.LOADED;
    }

    #tagsLoadFailed(albumPath: string, errorMessage: string): void {
        console.error(`Error loading tags of album [${albumPath}]: ${errorMessage}`);
        if (albumPath !== this.#albumPath) return;
        this.#status = TagLoadStatus.ERROR_LOADING;
        toast.push(`Error loading tags: ${errorMessage}`);
    }

    #galleryTagsLoaded(tags: GalleryTags): void {
        this.#galleryTags = tags;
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

    async #loadTags(albumPath: string, edits: number): Promise<void> {
        try {
            const response = await callApi(API.readAlbumTags, albumPath);
            if (!response.ok) throw new Error(await failureMessage(response));
            this.#tagsLoaded(albumPath, parseAlbumTags(await response.json()), edits);
        } catch (error) {
            this.#tagsLoadFailed(albumPath, error instanceof Error ? error.message : String(error));
        }
    }

    /** Suggestions are a convenience, so without them the editor works and says nothing */
    async #loadGalleryTags(): Promise<void> {
        try {
            const response = await callApi(API.galleryTags);
            if (!response.ok) throw new Error(await failureMessage(response));
            this.#galleryTagsLoaded(parseGalleryTags(await response.json()));
        } catch (error) {
            console.error(
                `Error loading the gallery's tags: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    /** Sends the queued steps one at a time, until none is left or one fails */
    async #send(): Promise<void> {
        const next = this.#queue.shift();
        if (next === undefined) {
            this.#allSaved();
            return;
        }
        const { step, reverse } = next;
        try {
            // Read now, not when the reversal was queued, since the step it reverses may have saved in between.
            const changed = reverse
                ? await this.#save(step.albumPath, opposite(step.kind), step.tag, this.#changedBy(step))
                : await this.#save(step.albumPath, step.kind, step.tag, step.media);
            if (!reverse) this.#stepSaved(step, changed);
        } catch (error) {
            this.#saveFailed(step.albumPath, error instanceof Error ? error.message : String(error));
            return;
        }
        await this.#send();
    }

    /** Gives `tag` to `media`, or takes it from them, and answers the media the server changed */
    async #save(albumPath: string, kind: Step['kind'], tag: string, media: readonly string[]): Promise<string[]> {
        if (media.length === 0) return [];
        const response = await callApi(API.changeAlbumTags, albumPath, { media: [...media], tag, action: kind });
        if (!response.ok) throw new Error(await failureMessage(response));
        return parseTagsChanged(await response.json()).changed;
    }
}
export const tagEditMachine = new TagEditMachine();
