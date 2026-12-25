import { describe, expect, it } from 'vitest';

import { documentsOf, neighboursOf } from '~/lib/book/research/researchBrowse';
import { parseResearchIndex } from '~/lib/book/research/researchIndex';

import { sampleIndex } from './researchFixtures';

const documents = documentsOf(parseResearchIndex(sampleIndex()));
const [first, second] = documents;

describe('neighboursOf', () => {
    it('follows the order of the list it is given', () => {
        expect(documents).toHaveLength(2);
        expect(neighboursOf(documents, first?.id ?? '')).toEqual({
            next: second,
            previous: null,
        });
        expect(neighboursOf(documents.toReversed(), first?.id ?? '')).toEqual({
            next: null,
            previous: second,
        });
    });

    it('knows no neighbours of a document that is not in the list', () => {
        expect(neighboursOf(documents, 'countries/atlantis')).toEqual({
            next: null,
            previous: null,
        });
    });
});
