import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { albumPath, isDayAlbumPath } from '@tacocat-gallery/shared';
import { albumLoadMachine } from '#lib/stores/AlbumLoadMachine.svelte.ts';

export const load: PageLoad = ({ params }) => {
    const dayPath = albumPath(albumPath('/', params.year), params.day);
    if (!isDayAlbumPath(dayPath)) error(404, `No such day: [${dayPath}]`);
    albumLoadMachine.fetch(dayPath);
    return { albumPath: dayPath };
};
