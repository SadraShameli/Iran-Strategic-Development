import { MatchMode } from '~/lib/book/search/PersianPattern';

export const LONGEST_QUERY = 200;

const MODES: ReadonlySet<string> = new Set(Object.values(MatchMode));

export function isMatchMode(value: null | string): value is MatchMode {
    return value !== null && MODES.has(value);
}
