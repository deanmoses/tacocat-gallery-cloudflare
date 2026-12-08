import { describe, expect, it } from 'vitest';
import { SHARE_ID_ALPHABET, SHARE_ID_LENGTH, isShareId } from './share.ts';

describe(isShareId, () => {
    it.each([
        { name: 'eight characters of the alphabet', text: '0123abcd', expected: true },
        { name: 'the alphabet’s last characters', text: 'stvwxyz9', expected: true },
        { name: 'seven characters', text: '0123abc', expected: false },
        { name: 'nine characters', text: '0123abcde', expected: false },
        { name: 'capitals', text: '0123ABCD', expected: false },
        { name: 'a day album’s name', text: '06-15', expected: false },
        { name: 'nothing', text: '', expected: false },
        ...['i', 'l', 'o', 'u'].map((letter) => ({
            name: `the look-alike ${letter}`,
            text: `0123abc${letter}`,
            expected: false,
        })),
    ])('$name: $expected', ({ text, expected }) => {
        expect(isShareId(text)).toBe(expected);
    });

    it('takes every character an ID is made from', () => {
        const ids = Array.from(SHARE_ID_ALPHABET, (character) => character.repeat(SHARE_ID_LENGTH));

        expect(ids.filter((id) => !isShareId(id))).toStrictEqual([]);
        expect(SHARE_ID_ALPHABET).toHaveLength(32);
    });
});
