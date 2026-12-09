import { defineParams } from '@sveltejs/kit/params';
import { isDayName, isMediaName, isYearName } from '@tacocat-gallery/shared';

export const params = defineParams({
    year: (param) => (isYearName(param) ? param : undefined),
    day: (param) => (isDayName(param) ? param : undefined),
    // A media name, or one with an extension as the URLs had them until 2026: the page sends those on to the name
    // without it.
    media: (param) => (isMediaName(param) || param.includes('.') ? param : undefined),
});
