import { describe, expect, it } from 'vitest';

import { NO_BREAK_SPACE } from '~/lib/book/characters';
import { tieLastWords } from '~/lib/front/tieLastWords';

describe('tieLastWords', () => {
    it('keeps the last two words on one line', () => {
        expect(tieLastWords('the economy and the future.')).toBe(
            `the economy and the${NO_BREAK_SPACE}future.`,
        );
    });

    it.each(['a crisis of ', 'future.', ''])('leaves "%s" as it is', (text) => {
        expect(tieLastWords(text)).toBe(text);
    });
});
