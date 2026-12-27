import { describe, expect, it } from 'vitest';
import { sampleSnapshot, VERSION_B } from '~tests/unit/components/fixtures';

import { createSearcher } from '~/components/search/createSearcher';
import { MatchMode } from '~/lib/book/search/PersianPattern';

const request = { limit: 10, mode: MatchMode.Substring, query: 'باغچه' };

describe('createSearcher', () => {
    it('searches the whole book', () => {
        const result = createSearcher(sampleSnapshot()).search(request);

        expect(result.hits.map((hit) => hit.blockId)).toEqual([
            'c6-b2',
            'n1-b1',
        ]);
    });

    it('limits a search to one chapter', () => {
        const result = createSearcher(sampleSnapshot()).search({
            ...request,
            chapter: 6,
        });

        expect(result.hits.map((hit) => hit.blockId)).toEqual(['c6-b2']);
    });

    it('limits a search to one note', () => {
        const result = createSearcher(sampleSnapshot()).search({
            ...request,
            note: 1,
        });

        expect(result).toMatchObject({ total: 1 });
        expect(result.hits.map((hit) => hit.blockId)).toEqual(['n1-b1']);
    });

    it('reuses the searcher for the same build and replaces it for a new one', () => {
        const first = createSearcher(sampleSnapshot());

        expect(createSearcher(sampleSnapshot())).toBe(first);
        expect(createSearcher(sampleSnapshot({ version: VERSION_B }))).not.toBe(
            first,
        );
    });
});
