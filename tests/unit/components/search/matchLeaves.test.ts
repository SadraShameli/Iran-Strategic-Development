import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { matchLeaves } from '~/components/search/matchLeaves';
import {
    bookLeaves,
    bookStructure,
    leafKey,
} from '~/lib/book/editing/bookStructure';

const leaves = bookLeaves(bookStructure(sampleSnapshot()));

function keys(query: string): string[] {
    return matchLeaves(leaves, query).map(leafKey);
}

describe('matchLeaves', () => {
    it('finds chapters and notes by title or label in any spelling', () => {
        expect(keys('باغچه‌هاي')).toEqual(['chapter-1']);
        expect(keys('شهر')).toEqual(['chapter-1', 'note-1', 'chapter-6']);
        expect(keys('گیاه‌شناختی')).toEqual(['note-1']);
        expect(keys('فصل ششم')).toEqual(['chapter-6']);
    });

    it('finds a chapter by its number, including chapter zero', () => {
        expect(keys('۶')).toEqual(['chapter-6']);
        expect(keys('0')).toEqual(['chapter-0']);
    });

    it('finds nothing for a blank query or an unknown title', () => {
        expect(keys('  ')).toEqual([]);
        expect(keys('zzz')).toEqual([]);
    });

    it('finds every matching title, however many there are', () => {
        const many = Array.from({ length: 4 }, () => leaves).flat();

        expect(matchLeaves(many, 'شهر')).toHaveLength(12);
    });
});
