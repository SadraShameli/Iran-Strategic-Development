import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { parseKnownTitles } from '~/lib/book/corpus/knownTitles';

const TITLE = {
    kind: DocumentKind.Topic,
    slug: 'potting-soil',
    title: 'خاک گلدان',
};

describe('parseKnownTitles', () => {
    it('reads a list of titles', () => {
        expect(parseKnownTitles(JSON.stringify([TITLE]))).toEqual([TITLE]);
        expect(parseKnownTitles('[]')).toEqual([]);
    });

    it.each([
        ['text that is not JSON', '['],
        ['one title without a list', JSON.stringify(TITLE)],
        ['an unknown kind', JSON.stringify([{ ...TITLE, kind: 'book' }])],
        ['a slug with a path', JSON.stringify([{ ...TITLE, slug: '../x' }])],
        ['a blank title', JSON.stringify([{ ...TITLE, title: ' ' }])],
        ['an unknown field', JSON.stringify([{ ...TITLE, extra: 1 }])],
    ])('refuses %s', (_, text) => {
        expect(() => parseKnownTitles(text)).toThrow();
    });
});
