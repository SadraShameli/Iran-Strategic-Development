import { describe, expect, it } from 'vitest';

import { readingLine } from '~/lib/scroll/readingLine';

const LONG = { clientHeight: 800, scrollHeight: 5000 };

describe('readingLine', () => {
    it('stays near the top until the last screen', () => {
        expect(readingLine({ ...LONG, scrollTop: 0 })).toBe(96);
        expect(readingLine({ ...LONG, scrollTop: 3400 })).toBe(96);
    });

    it('reaches the lower edge at the end, so the last heading counts', () => {
        expect(readingLine({ ...LONG, scrollTop: 3800 })).toBe(448);
        expect(readingLine({ ...LONG, scrollTop: 4200 })).toBe(800);
    });

    it('starts at the top of a text that hardly scrolls', () => {
        const short = { clientHeight: 800, scrollHeight: 900 };

        expect(readingLine({ ...short, scrollTop: 0 })).toBe(96);
        expect(readingLine({ ...short, scrollTop: 100 })).toBe(800);
        expect(
            readingLine({ clientHeight: 800, scrollHeight: 800, scrollTop: 0 }),
        ).toBe(96);
    });
});
