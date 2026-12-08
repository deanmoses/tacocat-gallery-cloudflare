import { describe, expect, it } from 'vitest';
import { withoutGalleryLinks } from './shareLinks';

const PAGE = 'https://album.tacocat.com/0123abcd';

describe(withoutGalleryLinks, () => {
    it.each([
        { what: 'a root-relative link', href: '/2001/12-30' },
        { what: 'a link to a photo of this album', href: '/2001/12-31/felix' },
        { what: 'a link naming the gallery', href: 'https://pix.tacocat.com/2001/12-30' },
        { what: 'a link naming the staging gallery', href: 'https://staging-pix.tacocat.com/2001' },
        { what: 'a link naming the share host', href: 'https://album.tacocat.com/search' },
        { what: 'a relative link', href: '../12-30' },
    ])('replaces $what with its text', ({ href }) => {
        const html = `<p>See <a href="${href}">the <b>day before</b></a>.</p>`;

        expect(withoutGalleryLinks(html, PAGE)).toBe('<p>See the <b>day before</b>.</p>');
    });

    it.each([
        { what: 'a link to another site', html: '<p><a href="https://example.com/recipe">The recipe</a></p>' },
        { what: 'a link to another tacocat.com host', html: '<a href="https://www.tacocat.com/">Tacocat</a>' },
        { what: 'a mail link', html: '<a href="mailto:someone@example.com">Write</a>' },
        { what: 'a description with no link', html: '<p>Felix turns <i>one</i></p>' },
        { what: 'an empty description', html: '' },
    ])('keeps $what', ({ html }) => {
        expect(withoutGalleryLinks(html, PAGE)).toBe(html);
    });

    it('unwraps each gallery link and keeps the others beside them', () => {
        const html = '<a href="/2001">2001</a>, <a href="https://example.com/">out</a>, <a href="/">home</a>';

        expect(withoutGalleryLinks(html, PAGE)).toBe('2001, <a href="https://example.com/">out</a>, home');
    });
});
