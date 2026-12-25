import { describe, expect, it } from 'vitest';

import { HALF_SPACE, HAMZA_ABOVE, NO_BREAK_SPACE } from '~/lib/book/characters';
import { isPutAfterSigns, swallowedBy } from '~/lib/book/editing/swallowed';

const FATHA = '\u{64E}';
const LEFT_TO_RIGHT_MARK = '\u{200E}';
const RIGHT_TO_LEFT_MARK = '\u{200F}';
const ZERO_WIDTH_JOINER = '\u{200D}';

interface Case {
    readonly composed: string;
    readonly page: string;
    readonly text: string;
    readonly words: string;
}

function swallowedIn({ composed, page, text, words }: Case) {
    const from = text.indexOf('[');
    const stored = text.slice(0, from) + composed + text.slice(from + 1);
    let start = 0;
    while (start < page.length && page[start] === stored[start]) start += 1;
    let end = 0;
    while (
        end < Math.min(page.length, stored.length) - start &&
        page.at(-1 - end) === stored.at(-1 - end)
    ) {
        end += 1;
    }
    return swallowedBy(
        {
            change: {
                from: start,
                insert: page.slice(start, page.length - end),
                to: stored.length - end,
            },
            composed: { from, to: from + composed.length },
            words,
        },
        (a, b) => stored.slice(a, b),
    );
}

describe('swallowedBy', () => {
    it.each([
        ['a half-space', HALF_SPACE],
        ['a joiner', ZERO_WIDTH_JOINER],
        ['a vowel sign', FATHA],
        ['a hamza above', HAMZA_ABOVE],
        ['a right-to-left mark', RIGHT_TO_LEFT_MARK],
        ['a left-to-right mark', LEFT_TO_RIGHT_MARK],
        ['a no-break space', NO_BREAK_SPACE],
    ])('finds %s that went missing after the composed words', (_, sign) => {
        expect(
            swallowedIn({
                composed: 'س',
                page: 'می سلرود',
                text: `می [${sign}رود`,
                words: 'سل',
            }),
        ).toEqual({ after: sign, before: '' });
    });

    it('finds a letter that went missing before a composed half-space', () => {
        expect(
            swallowedIn({
                composed: '',
                page: `م${HALF_SPACE}رود`,
                text: 'می[رود',
                words: HALF_SPACE,
            }),
        ).toEqual({ after: '', before: 'ی' });
    });

    it('finds a sign that went missing before the composed words', () => {
        expect(
            swallowedIn({
                composed: 'س',
                page: 'میسلرود',
                text: `می${HALF_SPACE}[رود`,
                words: 'سل',
            }),
        ).toEqual({ after: '', before: HALF_SPACE });
    });

    it('finds what went missing on both sides', () => {
        expect(
            swallowedIn({
                composed: '',
                page: `م${FATHA}رود`,
                text: `می[${HALF_SPACE}رود`,
                words: FATHA,
            }),
        ).toEqual({ after: HALF_SPACE, before: 'ی' });
    });

    it('finds a sign that went missing when the words got shorter', () => {
        expect(
            swallowedIn({
                composed: 'سل',
                page: 'می سرود',
                text: `می [${HALF_SPACE}رود`,
                words: 'س',
            }),
        ).toEqual({ after: HALF_SPACE, before: '' });
    });

    it('finds a sign that went missing when the words stayed the same', () => {
        expect(
            swallowedIn({
                composed: 'سل',
                page: 'می سلرود',
                text: `می [${HALF_SPACE}رود`,
                words: 'سل',
            }),
        ).toEqual({ after: HALF_SPACE, before: '' });
    });

    it('finds nothing when only the composed words changed', () => {
        expect(
            swallowedIn({
                composed: `می${HALF_SPACE}رو`,
                page: 'او میرود رفت',
                text: 'او [ رفت',
                words: 'میرود',
            }),
        ).toEqual({ after: '', before: '' });
    });

    it.each([
        ['at its end', 'باغ[ سبز'],
        ['in its middle', 'با[غ سبز'],
    ])(
        'does not bring back a word that a suggestion replaced, with the cursor %s',
        (_, text) => {
            expect(
                swallowedIn({
                    composed: '',
                    page: 'خانه سبز',
                    text,
                    words: 'خانه',
                }),
            ).toBeNull();
        },
    );

    it('does not judge a change that is not the composed words', () => {
        expect(
            swallowedIn({
                composed: '',
                page: 'او سلامت رفت',
                text: 'او سل[ام رفت',
                words: 'سلامت',
            }),
        ).toBeNull();
    });
});

describe('isPutAfterSigns', () => {
    const TEXT = `می${HALF_SPACE}رود`;

    function isPutAt(position: number, insert = 'س'): boolean {
        return isPutAfterSigns(
            {
                change: { from: position, insert, to: position },
                composed: { from: 2, to: 2 },
                words: 'س',
            },
            (from, to) => TEXT.slice(from, to),
        );
    }

    it('sees that the browser wrote after the sign beside the cursor', () => {
        expect(isPutAt(3)).toBe(true);
    });

    it.each([
        ['at the cursor', 2, 'س'],
        ['after a letter', 4, 'س'],
        ['after the sign, but other words', 3, 'ش'],
    ])('does not take over a change %s', (_, position, insert) => {
        expect(isPutAt(position, insert)).toBe(false);
    });
});
