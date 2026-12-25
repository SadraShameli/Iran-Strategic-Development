import { describe, expect, it } from 'vitest';

import { layoutResearchDocument } from '~/lib/book/research/researchLayout';
import { matchesIn } from '~/lib/book/research/researchMatches';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

const BODY = [
    '# باغ و باغبان',
    '',
    'یک **باغ** کوچک و [باغ](https://example.org/باغ) دیگر.',
    '',
    '```',
    'باغ',
    '```',
    '',
    '| باغ | شهر |',
    '| --- | --- |',
    '| باغ | باغ |',
    '',
    '- باغ',
].join('\n');

describe('matchesIn', () => {
    it('counts the marks that the page draws, in reading order', () => {
        const expression = PersianPattern.compile(
            'باغ',
            MatchMode.Substring,
        )?.toRegExp();
        if (!expression) throw new Error('no pattern');

        expect(
            matchesIn(layoutResearchDocument(BODY, 9), expression).map(
                ({ anchor, order }) => [anchor, order],
            ),
        ).toEqual([
            [9, 0],
            [9, 1],
            [11, 0],
            [11, 1],
            [13, 0],
            [17, 0],
            [19, 0],
            [19, 1],
            [21, 0],
        ]);
    });

    it('knows the line of the file besides the paragraph it stands in', () => {
        const paragraph = 'باغ\\\nخاک\\\nباغ و باغ';

        expect(
            matchesIn(layoutResearchDocument(paragraph, 1), /باغ/gu),
        ).toEqual([
            { anchor: 1, line: 1, order: 0 },
            { anchor: 1, line: 3, order: 1 },
            { anchor: 1, line: 3, order: 2 },
        ]);
    });
});
