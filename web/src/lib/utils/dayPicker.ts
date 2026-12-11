import type { Album } from '#lib/models/GalleryItemInterfaces.ts';
import { albumKey } from '@tacocat-gallery/shared';

export interface MonthOption {
    /** 1 to 12 */
    readonly month: number;
    readonly label: string;
}

export interface DayOption {
    readonly day: number;
    readonly name: string;
    readonly taken: boolean;
}

/** A day album's name, `06-15`, from a month and day of the month */
export function dayName(month: number, day: number): string {
    return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Day 0 of the next month is the last day of this one, February 29 included in a leap year. */
export function daysInMonth(year: number, month: number): number {
    const date = new Date(0);
    date.setFullYear(year, month, 0);
    return date.getDate();
}

export function monthOptions(): MonthOption[] {
    return Array.from({ length: 12 }, (_, index) => ({
        month: index + 1,
        label: new Date(2000, index, 1).toLocaleString(undefined, { month: 'long' }),
    }));
}

export function dayOptions(year: number, month: number, taken: ReadonlySet<string>): DayOption[] {
    return Array.from({ length: daysInMonth(year, month) }, (_, index) => {
        const name = dayName(month, index + 1);
        return { day: index + 1, name, taken: taken.has(name) };
    });
}

/**
 * Where the pickers start: today in the current year, else January 1, moved forward to the first day without an album,
 * so that a year with a free day never starts on a taken one.
 */
export function initialDay(year: number, taken: ReadonlySet<string>, today: Date): { month: number; day: number } {
    const thisYear = today.getFullYear() === year;
    const start = new Date(0);
    start.setFullYear(year, thisYear ? today.getMonth() : 0, thisYear ? today.getDate() : 1);
    for (const date = new Date(start); date.getFullYear() === year; date.setDate(date.getDate() + 1)) {
        if (!taken.has(dayName(date.getMonth() + 1, date.getDate()))) {
            return { month: date.getMonth() + 1, day: date.getDate() };
        }
    }
    return { month: start.getMonth() + 1, day: start.getDate() };
}

/** The names of a year's day albums, `06-15`; none while the year has not loaded */
export function takenDays(year: Album | undefined): Set<string> {
    return new Set((year?.albums ?? []).flatMap((album) => albumKey(album.path)?.itemName ?? []));
}

/** The month and day a day album's name, `06-15`, stands for */
export function monthAndDay(name: string): { month: number; day: number } {
    const [month = 1, day = 1] = name.split('-').map(Number);
    return { month, day };
}
