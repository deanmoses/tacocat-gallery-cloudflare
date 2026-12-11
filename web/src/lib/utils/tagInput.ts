/**
 * What the tag editor makes of typed text and of the tags it can suggest.
 */

import type { GalleryTags } from '@tacocat-gallery/shared';

const SEPARATOR = /[,;]/v;

/** How much of a tag's selection carries it */
export type TagCoverage = 'all' | 'some' | 'none';

/** Whether `count` of `size` selected media items carry a tag; nothing selected carries nothing */
export function tagCoverage(count: number, size: number): TagCoverage {
    if (size > 0 && count === size) return 'all';
    return count > 0 ? 'some' : 'none';
}

/** The tags typed into the field, separated by semicolons or commas, each once */
export function parseTagInput(input: string): string[] {
    return [
        ...new Set(
            input
                .split(SEPARATOR)
                .map((tag) => tag.trim())
                .filter((tag) => tag !== ''),
        ),
    ];
}

/**
 * Every tag to suggest from, the gallery's most used first then any the album alone has. Spellings that differ only in
 * case are one tag, ranked by their uses together and shown in the most used of them.
 */
export function tagVocabulary(galleryTags: GalleryTags, albumTags: readonly string[]): string[] {
    const merged = new Map<string, { spelling: string; most: number; total: number }>();
    for (const { tag, count } of [...galleryTags, ...albumTags.map((albumTag) => ({ tag: albumTag, count: 0 }))]) {
        const key = tag.toLowerCase();
        const entry = merged.get(key);
        if (entry === undefined) {
            merged.set(key, { spelling: tag, most: count, total: count });
        } else {
            entry.total += count;
            if (count > entry.most) {
                entry.spelling = tag;
                entry.most = count;
            }
        }
    }
    return [...merged.values()].toSorted((first, second) => second.total - first.total).map(({ spelling }) => spelling);
}

/** The tag being typed: what follows the last separator */
function lastToken(input: string): string {
    const tokens = input.split(SEPARATOR);
    return (tokens.at(-1) ?? '').trim().toLowerCase();
}

/**
 * Tags that complete the one being typed, in the vocabulary's order. A tag matches from the start of any of its words,
 * so `cod` finds `Cape Cod`; one already typed in full is not suggested.
 */
export function suggestTags(input: string, vocabulary: readonly string[], limit = 6): string[] {
    const token = lastToken(input);
    if (token === '') return [];
    return vocabulary
        .filter((tag) => {
            const lower = tag.toLowerCase();
            return lower !== token && (lower.startsWith(token) || lower.includes(` ${token}`));
        })
        .slice(0, limit);
}

/** The field's text with the tag being typed replaced by `tag`, ready for the next one */
export function completeTagInput(input: string, tag: string): string {
    const tokens = input.split(SEPARATOR).map((token) => token.trim());
    tokens[tokens.length - 1] = tag;
    return `${tokens.join('; ')}; `;
}
