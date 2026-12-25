import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { parseResearchDocument } from '~/lib/book/research/researchDocument';
import { parseResearchIndex } from '~/lib/book/research/researchIndex';
import {
    parseDocumentResponse,
    parseIndexResponse,
    parseSearchResponse,
} from '~/lib/book/research/researchSchemas';
import { ResearchScan } from '~/lib/book/research/researchSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import {
    FINLAND_BODY,
    researchFixture,
    researchTextOf,
    sampleArchive,
    sampleIndex,
} from './researchFixtures';

function roundTrip(value: unknown): unknown {
    const json = JSON.stringify(value);
    return JSON.parse(json);
}

describe('research API responses', () => {
    it('accept what the server sends', () => {
        const index = parseResearchIndex(sampleIndex());
        const { text } = researchFixture('فنلاند.docx', FINLAND_BODY);
        const document = parseResearchDocument('countries/finland', text);
        const scan = new ResearchScan(
            sampleArchive().map((fixture) =>
                researchTextOf(fixture.id, fixture.text),
            ),
            { limit: 10, mode: MatchMode.Substring, query: 'آموزش' },
        );
        while (!scan.isComplete) scan.scanNext();
        const search = scan.result();

        expect(parseIndexResponse(roundTrip(index))).toEqual(index);
        expect(parseDocumentResponse(roundTrip(document))).toEqual(document);
        expect(parseSearchResponse(roundTrip(search))).toEqual(search);
    });

    it('reject anything else', () => {
        expect(parseIndexResponse({ kinds: [{ kind: 'book' }] })).toBeNull();
        expect(parseDocumentResponse({ body: 1 })).toBeNull();
        expect(parseSearchResponse(null)).toBeNull();
        expect(
            parseDocumentResponse({
                body: '',
                bodyStartLine: 1,
                id: 'countries/finland',
                kind: DocumentKind.Country,
                source: null,
                title: 'فنلاند',
            })?.kind,
        ).toBe(DocumentKind.Country);
    });
});
