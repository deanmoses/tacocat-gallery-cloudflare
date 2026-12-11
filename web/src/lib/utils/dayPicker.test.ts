import { describe, expect, it } from 'vitest';
import type { Album } from '#lib/models/GalleryItemInterfaces.ts';
import { dayName, dayOptions, daysInMonth, initialDay, monthAndDay, monthOptions, takenDays } from './dayPicker';

describe(dayName, () => {
    it('pads the month and day to two digits', () => {
        expect(dayName(6, 5)).toBe('06-05');
        expect(dayName(12, 31)).toBe('12-31');
    });
});

describe(daysInMonth, () => {
    it.each([
        { year: 2001, month: 1, days: 31 },
        { year: 2001, month: 4, days: 30 },
        { year: 2001, month: 2, days: 28 },
        { year: 2004, month: 2, days: 29 },
        { year: 1900, month: 2, days: 28 },
        { year: 2000, month: 2, days: 29 },
        { year: 2001, month: 12, days: 31 },
    ])('$year-$month has $days days', ({ year, month, days }) => {
        expect(daysInMonth(year, month)).toBe(days);
    });
});

describe(monthOptions, () => {
    it('lists the twelve months by name', () => {
        const months = monthOptions();

        expect(months.map((option) => option.month)).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
        expect(months[5]?.label).toBe(new Date(2000, 5, 1).toLocaleString(undefined, { month: 'long' }));
    });
});

describe(dayOptions, () => {
    it('lists the days of the month, marking the taken ones', () => {
        const days = dayOptions(2001, 6, new Set(['06-15', '07-01']));

        expect(days).toHaveLength(30);
        expect(days[0]).toStrictEqual({ day: 1, name: '06-01', taken: false });
        expect(days.filter((option) => option.taken).map((option) => option.name)).toStrictEqual(['06-15']);
    });

    it('offers February 29 only in a leap year', () => {
        expect(dayOptions(2004, 2, new Set()).at(-1)?.name).toBe('02-29');
        expect(dayOptions(2001, 2, new Set()).at(-1)?.name).toBe('02-28');
    });
});

describe(initialDay, () => {
    const today = new Date(2026, 11, 10);

    it('starts on today in the current year', () => {
        expect(initialDay(2026, new Set(), today)).toStrictEqual({ month: 12, day: 10 });
    });

    it('starts on January 1 in any other year', () => {
        expect(initialDay(2001, new Set(), today)).toStrictEqual({ month: 1, day: 1 });
    });

    it('moves past days that already have an album', () => {
        expect(initialDay(2026, new Set(['12-10', '12-11']), today)).toStrictEqual({ month: 12, day: 12 });
        expect(initialDay(2001, new Set(['01-01']), today)).toStrictEqual({ month: 1, day: 2 });
    });

    it('stays put when the rest of the year is taken', () => {
        const rest = new Set(Array.from({ length: 22 }, (_, index) => dayName(12, index + 10)));

        expect(initialDay(2026, rest, today)).toStrictEqual({ month: 12, day: 10 });
    });
});

describe(takenDays, () => {
    it("names the year's day albums", () => {
        const year = { albums: [{ path: '/2001/06-15/' }, { path: '/2001/12-25/' }] } as unknown as Album;

        expect(takenDays(year)).toStrictEqual(new Set(['06-15', '12-25']));
    });

    it('is empty while the year has not loaded', () => {
        expect(takenDays(undefined)).toStrictEqual(new Set());
    });
});

describe(monthAndDay, () => {
    it('reads the month and day from a name', () => {
        expect(monthAndDay('06-05')).toStrictEqual({ month: 6, day: 5 });
    });
});
