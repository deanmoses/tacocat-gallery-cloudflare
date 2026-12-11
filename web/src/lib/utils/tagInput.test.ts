import { describe, expect, it } from 'vitest';
import { completeTagInput, parseTagInput, suggestTags, tagCoverage, tagVocabulary } from './tagInput.ts';

describe(tagCoverage, () => {
    it.each([
        { name: 'every selected photo has the tag', count: 3, size: 3, coverage: 'all' },
        { name: 'some do', count: 1, size: 3, coverage: 'some' },
        { name: 'none does', count: 0, size: 3, coverage: 'none' },
        { name: 'nothing is selected', count: 0, size: 0, coverage: 'none' },
    ])('is $coverage when $name', ({ count, size, coverage }) => {
        expect(tagCoverage(count, size)).toBe(coverage);
    });
});

describe(parseTagInput, () => {
    it.each([
        { name: 'one tag', input: 'beach', tags: ['beach'] },
        { name: 'tags apart by semicolons', input: 'beach; Cape Cod;sunset', tags: ['beach', 'Cape Cod', 'sunset'] },
        { name: 'tags apart by commas', input: 'beach, Cape Cod', tags: ['beach', 'Cape Cod'] },
        { name: 'a trailing separator, as a completion leaves', input: 'beach; ', tags: ['beach'] },
        { name: 'a tag typed twice', input: 'beach; beach', tags: ['beach'] },
        { name: 'nothing but separators and spaces', input: ' ; , ', tags: [] },
    ])('reads $name', ({ input, tags }) => {
        expect(parseTagInput(input)).toStrictEqual(tags);
    });
});

describe(tagVocabulary, () => {
    it("lists the gallery's tags most used first, then those the album alone has", () => {
        expect(
            tagVocabulary(
                [
                    { tag: 'beach', count: 4 },
                    { tag: 'trip', count: 9 },
                ],
                ['beach', 'sandcastle'],
            ),
        ).toStrictEqual(['trip', 'beach', 'sandcastle']);
    });

    it('ranks spellings that differ only in case as one tag, shown in the most used of them', () => {
        expect(
            tagVocabulary(
                [
                    { tag: 'beach', count: 150 },
                    { tag: 'dean', count: 104 },
                    { tag: 'Dean', count: 54 },
                    { tag: 'Lucie', count: 66 },
                    { tag: 'lucie', count: 20 },
                ],
                ['DEAN', 'Milo'],
            ),
        ).toStrictEqual(['dean', 'beach', 'Lucie', 'Milo']);
    });
});

describe(suggestTags, () => {
    const vocabulary = ['Cape Cod', 'camping', 'beach', 'ice cream', 'Felix'];

    it.each([
        { name: 'the start of a tag, whatever its case', input: 'ca', suggested: ['Cape Cod', 'camping'] },
        { name: 'the start of a later word of a tag', input: 'cod', suggested: ['Cape Cod'] },
        { name: 'only the tag being typed, after a separator', input: 'beach; fe', suggested: ['Felix'] },
        { name: 'nothing in the middle of a word', input: 'each', suggested: [] },
        { name: 'nothing for a tag already typed in full', input: 'Beach', suggested: [] },
        { name: 'nothing before anything is typed', input: 'beach; ', suggested: [] },
    ])('suggests $name', ({ input, suggested }) => {
        expect(suggestTags(input, vocabulary)).toStrictEqual(suggested);
    });

    it('suggests no more than its limit, the first in the vocabulary', () => {
        expect(suggestTags('c', vocabulary, 2)).toStrictEqual(['Cape Cod', 'camping']);
    });
});

describe(completeTagInput, () => {
    it.each([
        { name: 'the only tag', input: 'ca', completed: 'Cape Cod; ' },
        { name: 'the last tag, keeping those before it', input: 'beach;fe', completed: 'beach; Felix; ' },
    ])('replaces $name and leaves the field ready for another', ({ input, completed }) => {
        expect(completeTagInput(input, input === 'ca' ? 'Cape Cod' : 'Felix')).toBe(completed);
    });
});
