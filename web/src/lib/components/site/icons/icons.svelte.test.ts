import type { Component } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from '#lib/test-support/render.svelte.ts';
import HomeIcon from './HomeIcon.svelte';
import MaskIcon from './MaskIcon.svelte';
import WaitingIcon from './WaitingIcon.svelte';

const ICONS = Object.entries(
    import.meta.glob<{ default: Component }>(['./*Icon.svelte', '!./Icon.svelte'], { eager: true }),
).map(([file, module]) => ({ name: file.slice(2), icon: module.default }));

const EM = 100;

/** Renders an icon and moves its drawing into a parent laid out by `style`, beside text, at 100px to the em. */
function drawnIn(
    icon: Component<{ size?: string }>,
    style: string,
    size?: string,
): { svg: SVGSVGElement; parent: HTMLElement } {
    render(icon, size === undefined ? {} : { size });
    const svg = document.querySelector('svg');
    if (svg === null) throw new Error('The icon drew nothing');
    const parent = document.createElement('div');
    parent.style.cssText = `font: ${EM}px Arial, sans-serif; width: max-content; ${style}`;
    svg.parentElement?.append(parent);
    parent.append(svg, 'Edit');
    return { svg, parent };
}

function glyphOf(svg: SVGSVGElement): SVGPathElement {
    const path = svg.querySelector('path');
    if (path === null) throw new Error('The icon has no path');
    return path;
}

function middle(rect: DOMRect): number {
    return rect.top + rect.height / 2;
}

describe('every icon', () => {
    it.each(ICONS)('$name is drawn in a box the size of its glyph, with no space around it', ({ icon }) => {
        const { svg } = drawnIn(icon, '');

        const box = svg.getBoundingClientRect();
        const glyph = glyphOf(svg).getBoundingClientRect();
        const slack = Math.max(glyph.width, glyph.height) / 100;

        expect(Math.abs(glyph.left - box.left)).toBeLessThan(slack);
        expect(Math.abs(glyph.right - box.right)).toBeLessThan(slack);
        expect(Math.abs(glyph.top - box.top)).toBeLessThan(slack);
        expect(Math.abs(glyph.bottom - box.bottom)).toBeLessThan(slack);
    });
});

// A wide glyph, a tall one and one larger than the text, since an offset that suits one height misplaces another.
describe.each([
    { name: 'a wide icon', icon: MaskIcon },
    { name: 'a tall icon', icon: WaitingIcon },
    { name: 'an icon larger than the text', icon: HomeIcon },
])('$name', ({ icon }) => {
    it('is centred in a button that centres what it holds', () => {
        const { svg, parent } = drawnIn(icon, 'display: flex; align-items: center;');

        expect(Math.abs(middle(svg.getBoundingClientRect()) - middle(parent.getBoundingClientRect()))).toBeLessThan(1);
    });

    it('sits in a line of text with its middle at the middle of a capital letter', () => {
        const { svg, parent } = drawnIn(icon, '');
        const baseline = document.createElement('i');
        baseline.style.cssText = 'display: inline-block; width: 0; height: 0;';
        parent.append(baseline);
        const capitalMiddle = baseline.getBoundingClientRect().bottom - 0.35 * EM;

        expect(Math.abs(middle(svg.getBoundingClientRect()) - capitalMiddle)).toBeLessThan(1);
    });

    it('is as long on its longer side as the size it is given', () => {
        const { svg } = drawnIn(icon, '', '2em');
        const { width, height } = svg.getBoundingClientRect();

        expect(Math.max(width, height)).toBeCloseTo(2 * EM, 0);
    });
});
