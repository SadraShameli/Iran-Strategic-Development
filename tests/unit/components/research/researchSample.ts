import type { ResearchIndex } from '~/lib/book/research/researchIndex';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    parseResearchDocument,
    type ResearchDocument,
} from '~/lib/book/research/researchDocument';

const FINLAND = [
    '---',
    'title: فنلاند',
    'source: finland.docx',
    `sha256: ${'a'.repeat(64)}`,
    'kind: country',
    'id: countries/finland',
    '---',
    '',
    '## سنت باغچه‌ای فنلاند',
    '',
    'هر محله فنلاند چند باغ مشترک دارد.',
    '',
    'باغبانان فنلاند ابزار باغچه‌اي را با هم می‌خرند.',
    '',
].join('\n');

export function sampleDocument(): ResearchDocument {
    return parseResearchDocument('countries/finland', FINLAND);
}

export function sampleIndex(): ResearchIndex {
    return {
        kinds: [
            {
                documents: [
                    {
                        file: 'countries/finland.md',
                        id: 'countries/finland',
                        kind: DocumentKind.Country,
                        parts: [
                            { end: 13, start: 9, title: 'سنت باغچه‌ای فنلاند' },
                        ],
                        title: 'فنلاند',
                        words: 20,
                    },
                ],
                kind: DocumentKind.Country,
                label: 'Country studies',
            },
            {
                documents: [
                    {
                        file: 'rc/p16-rc02.md',
                        id: 'rc/p16-rc02',
                        kind: DocumentKind.Rc,
                        parts: [],
                        title: 'P16-RC02',
                        words: 1234,
                    },
                ],
                kind: DocumentKind.Rc,
                label: 'RC dossiers',
            },
        ],
    };
}
