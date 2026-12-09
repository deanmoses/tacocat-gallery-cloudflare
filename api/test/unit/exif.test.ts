import croppedAvifDataUrl from '../../fixtures/CroppedAvif.avif?inline';
import croppedHeicDataUrl from '../../fixtures/CroppedHeic.heic?inline';
import croppedPortraitHeicDataUrl from '../../fixtures/CroppedPortraitHeic.heic?inline';
import heicDataUrl from '../../fixtures/FullMetadataHeic.heic?inline';
import jpgDataUrl from '../../fixtures/FullMetadata.jpg?inline';
import noDescriptionDataUrl from '../../fixtures/NoDescription.jpg?inline';
import bareHeicDataUrl from '../../fixtures/NoDescriptionOrKeywordsOrCopyrightHeic.heic?inline';
import noHeadlineDataUrl from '../../fixtures/NoHeadline.jpg?inline';
import noTagsDataUrl from '../../fixtures/NoTags.jpg?inline';
import noTitleDataUrl from '../../fixtures/NoTitle.jpg?inline';
import noTitleOrHeadlineDataUrl from '../../fixtures/NoTitleOrHeadline.jpg?inline';
import turnedDataUrl from '../../fixtures/PortraitOrientation6.jpg?inline';
import pngDataUrl from '../../fixtures/pngFormat.png?inline';
import { describe, expect, it } from 'vitest';
import { readImage } from '../../src/media/exif';
import { fixtureBytes } from '../gallery';

describe(readImage, () => {
    const swift = {
        description: "Portriat from the cover of Taylor's Lover album",
        tags: ['Taylor', 'Swift', 'TSwift', 'rock', 'star', 'album', 'cover'],
    };

    // The AWS Lambda's own fixtures, and what its tests expect of each, so a file captioned once reads the same on
    // either site. The JPEGs carry IPTC and XMP, the HEICs and the PNG only XMP.
    it.each([
        {
            name: 'a JPEG with every IPTC field',
            file: jpgDataUrl,
            facts: {
                width: 300,
                height: 225,
                title: 'My Image Title',
                description: 'My image description',
                tags: ['halloween', 'dog', 'parade'],
            },
        },
        {
            name: 'a JPEG with no description',
            file: noDescriptionDataUrl,
            facts: { width: 220, height: 212, title: 'Taylor Swift', description: null, tags: swift.tags },
        },
        {
            name: 'a JPEG whose title is only in its headline, its XMP title blank',
            file: noTitleDataUrl,
            facts: { width: 220, height: 212, title: 'Taylor Swift', ...swift },
        },
        {
            name: 'a JPEG whose title is only in its IPTC object name',
            file: noHeadlineDataUrl,
            facts: { width: 220, height: 212, title: 'Taylor Swift', ...swift },
        },
        {
            name: 'a JPEG with neither title nor headline',
            file: noTitleOrHeadlineDataUrl,
            facts: { width: 220, height: 212, title: null, ...swift },
        },
        {
            name: 'a JPEG with no keywords',
            file: noTagsDataUrl,
            facts: { width: 220, height: 212, title: 'Taylor Swift', description: swift.description, tags: null },
        },
        // Its tiles and its 2016x1512 auxiliary image each have an `ispe` of their own; the size is the primary item's.
        {
            name: 'a HEIC, whose caption is only in XMP',
            file: heicDataUrl,
            facts: {
                width: 4032,
                height: 3024,
                title: 'Test Image Title',
                description: 'Test description',
                tags: ['test1', 'test2', 'test3'],
            },
        },
        {
            name: 'a HEIC with only a title and a headline',
            file: bareHeicDataUrl,
            facts: { width: 4032, height: 3024, title: 'Test Image Title', description: null, tags: null },
        },
        // Cropped with sips, which leaves the camera's 4032x3024 in EXIF, so the size is the image's own.
        {
            name: 'a cropped HEIC whose EXIF still has the size it was taken at',
            file: croppedHeicDataUrl,
            facts: {
                width: 1000,
                height: 600,
                title: 'Test Image Title',
                description: 'Test description',
                tags: ['test1', 'test2', 'test3'],
            },
        },
        {
            name: 'a cropped HEIC shown turned a quarter, its EXIF size stale',
            file: croppedPortraitHeicDataUrl,
            facts: {
                width: 600,
                height: 1000,
                title: 'Test Image Title',
                description: 'Test description',
                tags: ['test1', 'test2', 'test3'],
            },
        },
        {
            name: 'a cropped AVIF whose EXIF still has the size it was taken at',
            file: croppedAvifDataUrl,
            facts: {
                width: 1000,
                height: 600,
                title: 'Test Image Title',
                description: 'Test description',
                tags: ['test1', 'test2', 'test3'],
            },
        },
        {
            name: 'a PNG with no caption',
            file: pngDataUrl,
            facts: { width: 220, height: 212, title: null, description: null, tags: null },
        },
        // The pixels are stored landscape and shown turned a quarter, so the size is the shown one, as every crop is.
        {
            name: 'a JPEG shown turned by its EXIF orientation, captioned in Bridge',
            file: turnedDataUrl,
            facts: {
                width: 600,
                height: 800,
                title: 'The Gregangelo Museum',
                description: null,
                tags: ['Terry', 'Joyce', 'Gregangelo', 'museum'],
            },
        },
    ])('reads $name', async ({ file, facts }) => {
        await expect(readImage(fixtureBytes(file))).resolves.toStrictEqual({ ok: true, facts });
    });

    it('says why a file that is no image cannot be one', async () => {
        await expect(readImage(new Uint8Array(10))).resolves.toStrictEqual({
            ok: false,
            error: expect.stringContaining('not a readable image'),
        });
    });

    it('reads the size from the head of a HEIC cut off in its pixels', async () => {
        await expect(readImage(fixtureBytes(croppedHeicDataUrl).slice(0, 8192))).resolves.toMatchObject({
            ok: true,
            facts: { width: 1000, height: 600 },
        });
    });

    // No fixture has a 64-bit box size, a version 1 `pitm` or `ipma`, wide property indexes or these turns.
    it.each([
        { irot: 1, size: { width: 3000, height: 4000 } },
        { irot: 2, size: { width: 4000, height: 3000 } },
        // Only the low two bits are the angle; the rest are reserved.
        { irot: 0b1111_1101, size: { width: 3000, height: 4000 } },
    ])('reads a HEIF whose boxes take their wider forms, turned by irot $irot', async ({ irot, size }) => {
        await expect(readImage(widestHeif(irot))).resolves.toStrictEqual({
            ok: true,
            facts: { ...size, title: null, description: null, tags: null },
        });
    });

    it('says why a HEIC cut off inside its metadata cannot be read', async () => {
        await expect(readImage(fixtureBytes(croppedHeicDataUrl).slice(0, 600))).resolves.toStrictEqual({
            ok: false,
            error: expect.any(String),
        });
    });
});

/** Boxes alone, no pixels: a 4000x3000 primary item turned by `irot`, and a 100x100 item ahead of it in `ipma`. */
function widestHeif(irot: number): Uint8Array<ArrayBuffer> {
    const primary = 70_000;
    const ispe = box('ispe', fullBox(0, 0), u32(4000), u32(3000));
    const otherIspe = box('ispe', fullBox(0, 0), u32(100), u32(100));
    const rotation = box('irot', Uint8Array.of(irot));
    const ipma = box(
        'ipma',
        fullBox(1, 1),
        u32(2),
        u32(5),
        Uint8Array.of(1),
        u16(0x80_02),
        u32(primary),
        Uint8Array.of(2),
        u16(0x80_01),
        u16(0x80_03),
    );
    const meta = concat(
        fullBox(0, 0),
        box('pitm', fullBox(1, 0), u32(primary)),
        box('iprp', box('ipco', ispe, otherIspe, rotation), ipma),
    );
    const largeMeta = concat(u32(1), ascii('meta'), u32(0), u32(16 + meta.length), meta);
    return concat(box('ftyp', ascii('heic'), u32(0), ascii('mif1')), largeMeta);
}

function box(type: string, ...content: Uint8Array[]): Uint8Array {
    const body = concat(...content);
    return concat(u32(8 + body.length), ascii(type), body);
}

function fullBox(version: number, flags: number): Uint8Array {
    return concat(Uint8Array.of(version), Uint8Array.of(flags >> 16, (flags >> 8) & 0xff, flags & 0xff));
}

function u16(value: number): Uint8Array {
    return Uint8Array.of(value >> 8, value & 0xff);
}

function u32(value: number): Uint8Array {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value);
    return bytes;
}

function ascii(text: string): Uint8Array {
    return new TextEncoder().encode(text);
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
    const whole = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
    let at = 0;
    for (const part of parts) {
        whole.set(part, at);
        at += part.length;
    }
    return whole;
}
