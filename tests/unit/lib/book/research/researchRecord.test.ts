import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    inIndexOrder,
    researchFingerprint,
    type ResearchRecord,
} from '~/lib/book/research/researchRecord';

function record(overrides: Partial<ResearchRecord> = {}): ResearchRecord {
    return {
        id: 'countries/finland',
        kind: DocumentKind.Country,
        parts: [{ end: 12, start: 9, title: 'درآمد' }],
        text: 'متن',
        title: 'فنلاند',
        words: 1,
        ...overrides,
    };
}

describe('inIndexOrder', () => {
    it('orders by kind and then by id, without touching the given list', () => {
        const records = [
            record({ id: 'countries/japan' }),
            record({ id: 'countries/finland' }),
            record({ id: 'rc/p16-rc02', kind: DocumentKind.Rc }),
        ];

        expect(inIndexOrder(records).map(({ id }) => id)).toEqual([
            'rc/p16-rc02',
            'countries/finland',
            'countries/japan',
        ]);
        expect(records[0]?.id).toBe('countries/japan');
    });
});

describe('researchFingerprint', () => {
    it('is the same for the same document, whatever the order of the keys', () => {
        expect(
            researchFingerprint(
                record({ parts: [{ end: 12, start: 9, title: 'درآمد' }] }),
            ),
        ).toBe(researchFingerprint(record()));
    });

    it.each([
        ['kind', { kind: DocumentKind.Topic }],
        ['title', { title: 'ژاپن' }],
        ['words', { words: 2 }],
        ['text', { text: 'متن دیگر' }],
        ['parts', { parts: [] }],
        ['part titles', { parts: [{ end: 12, start: 9, title: 'پایان' }] }],
    ])('changes with the %s', (_, change) => {
        expect(researchFingerprint(record(change))).not.toBe(
            researchFingerprint(record()),
        );
    });
});
