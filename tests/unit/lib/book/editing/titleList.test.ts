import { describe, expect, it } from 'vitest';

import { parseTitleList } from '~/lib/book/editing/titleList';

describe('parseTitleList', () => {
    it('reads the translations of each Persian title', () => {
        const list = parseTitleList(
            'خاک: { en: Soil, nl: Grond }\n"آب": { en: Water }\n',
        );

        expect([...list]).toEqual([
            ['خاک', { en: 'Soil', nl: 'Grond' }],
            ['آب', { en: 'Water' }],
        ]);
    });

    it.each([
        '',
        '- خاک',
        'خاک: Soil',
        'خاک: { de: Boden }',
        'خاک: { en: "" }',
    ])('refuses %j', (text) => {
        expect(() => parseTitleList(text)).toThrow();
    });
});
