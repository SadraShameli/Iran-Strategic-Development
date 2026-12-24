import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    documentCount,
    filterResearchIndex,
    findIndexEntry,
    researchCitation,
} from '~/lib/book/research/researchBrowse';
import {
    parseResearchIndex,
    researchIndexOf,
} from '~/lib/book/research/researchIndex';

import { sampleIndex } from './researchFixtures';

const index = parseResearchIndex(sampleIndex());

describe('filterResearchIndex', () => {
    it('keeps every document for an empty filter', () => {
        expect(filterResearchIndex(index, '  ')).toBe(index);
        expect(documentCount(index)).toBe(2);
    });

    it('matches titles and ids across Persian spellings and drops empty kinds', () => {
        const korea = researchIndexOf([
            {
                id: 'countries/south-korea',
                kind: DocumentKind.Country,
                parts: [],
                title: 'کره جنوبی',
                words: 10,
            },
        ]);
        const byTitle = filterResearchIndex(index, 'فنلاند');
        const byId = filterResearchIndex(index, 'RC02');

        expect(byTitle.kinds.map((group) => group.kind)).toEqual([
            DocumentKind.Country,
        ]);
        expect(documentCount(byTitle)).toBe(1);
        expect(byId.kinds.map((group) => group.kind)).toEqual([
            DocumentKind.Rc,
        ]);
        expect(documentCount(filterResearchIndex(index, 'ژاپن'))).toBe(0);
        expect(documentCount(filterResearchIndex(korea, 'كره جنوبي'))).toBe(1);
    });

    it('finds an entry by id', () => {
        expect(findIndexEntry(index, 'countries/finland')?.title).toBe(
            'فنلاند',
        );
        expect(findIndexEntry(index, 'countries/japan')).toBeNull();
    });
});

describe('researchCitation', () => {
    it('cites the file, the line and the section like CLAUDE.md asks', () => {
        expect(researchCitation('countries/finland', 42, '۳. معلم')).toBe(
            '`content/research/countries/finland.md:42`, section «۳. معلم»',
        );
        expect(researchCitation('countries/finland', 42, null)).toBe(
            '`content/research/countries/finland.md:42`',
        );
        expect(researchCitation('countries/finland', null, null)).toBe(
            '`content/research/countries/finland.md`',
        );
    });
});
