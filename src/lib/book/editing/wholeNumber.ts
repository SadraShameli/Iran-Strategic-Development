import { toAsciiDigits } from '~/lib/book/persian';

const DIGITS = /^\d+$/u;

export function parseWholeNumber(value: null | string): null | number {
    if (value === null) return null;
    const digits = toAsciiDigits(value.trim());
    return DIGITS.test(digits) ? Number(digits) : null;
}
