import type { Place } from '~/components/front/scene/geography';

export type Country = keyof CountryPlaces;

type CountryPlaces = typeof PLACES;

const PLACES = {
    estonia: { latitude: 58.7, longitude: 25.5 },
    finland: { latitude: 64, longitude: 26 },
    germany: { latitude: 51, longitude: 10 },
    japan: { latitude: 36.5, longitude: 138 },
    netherlands: { latitude: 52.2, longitude: 5.3 },
    singapore: { latitude: 1.35, longitude: 103.8 },
    southKorea: { latitude: 36.5, longitude: 127.9 },
    switzerland: { latitude: 46.8, longitude: 8.2 },
    taiwan: { latitude: 23.7, longitude: 121 },
    unitedStates: { latitude: 39.5, longitude: -98 },
} as const satisfies Record<string, Place>;

export const COUNTRIES = [
    'finland',
    'netherlands',
    'germany',
    'japan',
    'singapore',
    'southKorea',
    'unitedStates',
    'estonia',
    'switzerland',
    'taiwan',
] as const satisfies readonly Country[];

export const COUNTRY_PLACES: readonly Place[] = COUNTRIES.map(
    (country) => PLACES[country],
);
