import { describe, expect, it } from 'vitest';

import {
    parseResearchLocation,
    researchHref,
} from '~/lib/book/research/researchLocation';
import { MatchMode } from '~/lib/book/search/PersianPattern';

function parse(query: string) {
    return parseResearchLocation(new URLSearchParams(query));
}

describe('research locations', () => {
    it('reads a document, a target and a search from the address', () => {
        expect(
            parse(
                `doc=countries/finland&line=42&heading=${encodeURIComponent('۳. معلم')}&q=${encodeURIComponent('آموزش')}&mode=whole-word`,
            ),
        ).toEqual({
            doc: 'countries/finland',
            heading: '۳. معلم',
            line: 42,
            mode: MatchMode.WholeWord,
            query: 'آموزش',
        });
    });

    it('ignores what it cannot use', () => {
        expect(
            parse('doc=%20&line=-3&heading=%20&q=%20%20&mode=fuzzy'),
        ).toEqual({
            doc: null,
            heading: null,
            line: null,
            mode: MatchMode.Substring,
            query: '',
        });
        expect(parse('line=4.5').line).toBeNull();
        expect(parse('doc=no/Such').doc).toBe('no/Such');
        expect(parse(`q=${'آ'.repeat(300)}`).query).toHaveLength(200);
    });

    it('writes readable links that read back the same', () => {
        const href = researchHref({
            doc: 'countries/finland',
            line: 42,
            mode: MatchMode.Exact,
            query: 'آموزش',
        });

        expect(href).toBe(
            `/research?doc=countries/finland&line=42&q=${encodeURIComponent('آموزش')}&mode=exact`,
        );
        expect(parse(href.split('?', 2)[1] ?? '')).toEqual({
            doc: 'countries/finland',
            heading: null,
            line: 42,
            mode: MatchMode.Exact,
            query: 'آموزش',
        });
        expect(researchHref({})).toBe('/research');
        expect(researchHref({ mode: MatchMode.Substring, query: 'x' })).toBe(
            '/research?q=x',
        );
    });
});
