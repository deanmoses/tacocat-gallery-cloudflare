import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { albumPath, isDayAlbumPath } from '@tacocat-gallery/shared';
import { albumLoadMachine } from '#lib/stores/AlbumLoadMachine.svelte.ts';
import { shareHost } from '#lib/utils/shareLinks.ts';

export const load: PageLoad = ({ params }) => {
    const yearPath = albumPath('/', params.year);
    const dayPath = albumPath(yearPath, params.day);
    // The route matches the shape of a day; whether the calendar has it is judged here.
    if (!isDayAlbumPath(dayPath)) error(404, `No such day: [${dayPath}]`);
    albumLoadMachine.fetch(dayPath);
    // The page's prev and next come from the year's child list. A reader shown this album alone has neither, and the
    // list of the year's albums is not theirs to have.
    if (!shareHost.isolated) albumLoadMachine.fetch(yearPath);
    return { albumPath: dayPath };
};
