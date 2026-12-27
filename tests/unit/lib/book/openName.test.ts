import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { fileName } from '~/lib/book/openName';

const snapshot = sampleSnapshot();
const LOOSE = 'content/book/loose-notes.md';

describe('fileName', () => {
    it('names a chapter by its label and title, whatever its text says', () => {
        const chapter = snapshot.chapters.find(({ file }) => file);

        expect(
            fileName(snapshot, chapter?.file ?? '', 'Order', 'عنوان دیگر'),
        ).toBe(`${chapter?.label ?? ''}: ${chapter?.title ?? ''}`);
    });

    it('names a text outside the book by its own heading', () => {
        expect(fileName(snapshot, LOOSE, 'Order', 'یادداشت‌های باغبان')).toBe(
            'یادداشت‌های باغبان',
        );
        expect(fileName(snapshot, LOOSE, 'Order')).toBeNull();
    });

    it('names the order of the book in the language of the page', () => {
        expect(fileName(null, MANIFEST_FILE, 'Order of the book')).toBe(
            'Order of the book',
        );
    });
});
