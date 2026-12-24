import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    parseResearchIndex,
    researchIndexOf,
} from '~/lib/book/research/researchIndex';

describe('parseResearchIndex', () => {
    it('reads back every kind, document and part the import writes', () => {
        const markdown = [
            '# Research archive',
            '',
            '## RC dossiers (1)',
            '',
            '### «P16-RC02»',
            '',
            '`rc/p16-rc02.md` · 55,648 words',
            '',
            '- lines 9–131: ممیزی گلدان‌ها',
            '',
            '## Country studies (1)',
            '',
            '### «فنلاند»',
            '',
            '`countries/finland.md` · 1,234 words',
            '',
            '- lines 9–40: باغ‌های فنلاند',
            String.raw`- lines 42–90: باغبان \| \`کد\` و \*تأکید\*`,
            '',
            '## Protocols (1)',
            '',
            '### «دستور بزرگ باغبانی «از بذر تا گلدان»»',
            '',
            '`protocols/mother-protocol.md` · 0 words',
            '',
            '## Unclassified documents (1)',
            '',
            String.raw`### «یادداشت \[پیش‌نویس]\_\*مهم\*»`,
            '',
            '`unclassified/doc-1a2b.md` · 12 words',
            '',
            String.raw`- lines 9–12: متن \[پیوست]`,
            '',
        ].join('\n');

        expect(parseResearchIndex(markdown)).toEqual({
            kinds: [
                {
                    documents: [
                        {
                            file: 'rc/p16-rc02.md',
                            id: 'rc/p16-rc02',
                            kind: DocumentKind.Rc,
                            parts: [
                                { end: 131, start: 9, title: 'ممیزی گلدان‌ها' },
                            ],
                            title: 'P16-RC02',
                            words: 55_648,
                        },
                    ],
                    kind: DocumentKind.Rc,
                    label: 'RC dossiers',
                },
                {
                    documents: [
                        {
                            file: 'countries/finland.md',
                            id: 'countries/finland',
                            kind: DocumentKind.Country,
                            parts: [
                                {
                                    end: 40,
                                    start: 9,
                                    title: 'باغ‌های فنلاند',
                                },
                                {
                                    end: 90,
                                    start: 42,
                                    title: 'باغبان | `کد` و *تأکید*',
                                },
                            ],
                            title: 'فنلاند',
                            words: 1234,
                        },
                    ],
                    kind: DocumentKind.Country,
                    label: 'Country studies',
                },
                {
                    documents: [
                        {
                            file: 'protocols/mother-protocol.md',
                            id: 'protocols/mother-protocol',
                            kind: DocumentKind.Protocol,
                            parts: [],
                            title: 'دستور بزرگ باغبانی «از بذر تا گلدان»',
                            words: 0,
                        },
                    ],
                    kind: DocumentKind.Protocol,
                    label: 'Protocols',
                },
                {
                    documents: [
                        {
                            file: 'unclassified/doc-1a2b.md',
                            id: 'unclassified/doc-1a2b',
                            kind: DocumentKind.Unclassified,
                            parts: [
                                { end: 12, start: 9, title: 'متن [پیوست]' },
                            ],
                            title: 'یادداشت [پیش‌نویس]_*مهم*',
                            words: 12,
                        },
                    ],
                    kind: DocumentKind.Unclassified,
                    label: 'Unclassified documents',
                },
            ],
        });
    });

    it('finds no kinds in an empty archive', () => {
        expect(parseResearchIndex('# Research archive\n')).toEqual({
            kinds: [],
        });
    });

    it('skips sections and entries it cannot read', () => {
        const markdown = [
            '# Research archive',
            '',
            '## Drafts (1)',
            '',
            '### «پیش‌نویس»',
            '',
            '`drafts/one.md` · 10 words',
            '',
            '## Country studies (2)',
            '',
            '### «بدون مسیر»',
            '',
            'no path here',
            '',
            '### «فنلاند»',
            '',
            '`countries/finland.md` · 1,200 words',
            '',
            '- lines 9–20: درآمد',
            '- an unrelated bullet',
            '',
        ].join('\n');

        expect(parseResearchIndex(markdown)).toEqual({
            kinds: [
                {
                    documents: [
                        {
                            file: 'countries/finland.md',
                            id: 'countries/finland',
                            kind: DocumentKind.Country,
                            parts: [{ end: 20, start: 9, title: 'درآمد' }],
                            title: 'فنلاند',
                            words: 1200,
                        },
                    ],
                    kind: DocumentKind.Country,
                    label: 'Country studies',
                },
            ],
        });
    });
});

describe('researchIndexOf', () => {
    it('groups the documents of the database by kind, in the order they come, with their file', () => {
        const entry = (id: string, kind: DocumentKind) => ({
            id,
            kind,
            parts: [{ end: 12, start: 9, title: 'گلدان' }],
            title: id,
            words: 3,
        });

        const { kinds } = researchIndexOf([
            entry('countries/japan', DocumentKind.Country),
            entry('rc/p16-rc02', DocumentKind.Rc),
            entry('countries/finland', DocumentKind.Country),
        ]);

        expect(
            kinds.map(({ documents, kind, label }) => [
                kind,
                label,
                documents.map(({ file }) => file),
            ]),
        ).toEqual([
            [DocumentKind.Rc, 'RC dossiers', ['rc/p16-rc02.md']],
            [
                DocumentKind.Country,
                'Country studies',
                ['countries/japan.md', 'countries/finland.md'],
            ],
        ]);
        expect(kinds[0]?.documents[0]?.parts).toEqual([
            { end: 12, start: 9, title: 'گلدان' },
        ]);
    });

    it('is empty without documents', () => {
        expect(researchIndexOf([])).toEqual({ kinds: [] });
    });
});
