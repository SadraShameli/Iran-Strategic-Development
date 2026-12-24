import { describe, expect, it } from 'vitest';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import {
    PickerItemKind,
    pickerSections,
} from '~/lib/book/editing/pickerSections';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import { sampleSnapshot } from '../../../components/fixtures';

const structure = bookStructure(sampleSnapshot());
const t = textIn(Locale.English, 'editor');
const FILES = [
    'content/book/book.yml',
    'content/book/part-1/method-note.md',
    'content/book/part-2/vision.md',
    'content/book/drafts/old-idea.md',
];

function shape(files: readonly string[]): string[] {
    return pickerSections(files, structure, t).map(
        (section) =>
            `${section.title ?? '·'}: ${section.items
                .map((item) =>
                    item.kind === PickerItemKind.File
                        ? item.file.replace('content/book/', '')
                        : `planned ${item.ref.kind} ${String(item.ref.number)}`,
                )
                .join(', ')}`,
    );
}

describe('pickerSections', () => {
    it('lists the book in order with planned entries, then book.yml and stray files', () => {
        expect(shape(FILES)).toEqual([
            '·: planned chapter 0',
            'بخش نخست: خاک و آب: planned chapter 1',
            '·: part-1/method-note.md, part-2/vision.md',
            'بخش دوم: پشت‌بام: planned chapter 7',
            'Book settings: book.yml',
            'Not in the book: drafts/old-idea.md',
        ]);
    });

    it('names each file by its chapter or note', () => {
        const vision = pickerSections(FILES, structure, t)
            .flatMap((section) => section.items)
            .find(
                (item) =>
                    item.kind === PickerItemKind.File &&
                    item.file.endsWith('vision.md'),
            );

        expect(vision).toMatchObject({
            label: 'فصل ششم',
            number: 6,
            title: 'پشت‌بام سبز شهر',
        });
    });

    it('works before the first build', () => {
        expect(
            pickerSections(
                ['content/book/book.yml', 'content/book/a.md'],
                [],
                t,
            ).map((section) => section.title),
        ).toEqual(['Book settings', 'Not in the book']);
    });

    it('names its own sections in Persian', () => {
        expect(
            pickerSections(
                ['content/book/book.yml', 'content/book/a.md'],
                [],
                textIn(Locale.Persian, 'editor'),
            ).map((section) => section.title),
        ).toEqual(['تنظیمات کتاب', 'بیرون از کتاب']);
    });
});
