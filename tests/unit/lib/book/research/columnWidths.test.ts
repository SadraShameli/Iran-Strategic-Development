import { describe, expect, it } from 'vitest';

import { columnWidths } from '~/lib/book/research/columnWidths';

describe('columnWidths', () => {
    it('keeps short columns narrow and gives text and long words room', () => {
        const [code = 0, text = 0, word = 0, address = 0] = columnWidths({
            header: ['کد', 'شرح', 'x', 'y'],
            rows: [
                {
                    cells: [
                        '**G1**',
                        'گل سرخ پشت پرچین چوبی خشک شد',
                        'GARDEN_PLAN_OF_THE_YEAR',
                        `https://example.com/${'a'.repeat(200)}`,
                    ],
                },
            ],
        });

        expect(code).toBeLessThan(4);
        expect(text).toBe(10);
        expect(word).toBeGreaterThan(10);
        expect(address).toBe(20);
    });
});
