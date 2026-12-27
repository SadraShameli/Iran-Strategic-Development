import { describe, expect, it } from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { bookStructure } from '~/lib/book/editing/bookStructure';
import {
    PickerItemKind,
    pickerSections,
} from '~/lib/book/editing/pickerSections';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const structure = bookStructure(sampleSnapshot());
const t = textIn(Locale.English, 'editor');
const FILES = [
    'content/book/book.yml',
    'content/book/part-1/method-note.md',
    'content/book/part-2/vision.md',
    'content/book/drafts/old-idea.md',
];

function shape(files: readonly string[]): string[] {
    return pickerSections({ files }, structure, t).map(
        (section) =>
            `${section.title ?? '·'}: ${section.items
                .map((item) =>
                    item.kind === PickerItemKind.Planned
                        ? `planned ${item.ref.kind} ${String(item.ref.number)}`
                        : `${item.kind === PickerItemKind.PutBack ? 'put back ' : ''}${item.file.replace('content/book/', '')}`,
                )
                .join(', ')}`,
    );
}

describe('pickerSections', () => {
    it('lists the book in order with planned entries, then stray files, with the order of the book apart at the end', () => {
        expect(shape(FILES)).toEqual([
            '·: planned chapter 0',
            'بخش نخست: خاک و آب: planned chapter 1',
            '·: part-1/method-note.md, part-2/vision.md',
            'بخش دوم: پشت‌بام: planned chapter 7',
            'Not in the book: drafts/old-idea.md, put back drafts/old-idea.md',
            'For the administrator: book.yml',
        ]);
    });

    it('names each file by its chapter or note', () => {
        const vision = pickerSections({ files: FILES }, structure, t)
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

    it('names loose and removed files by the titles it is given', () => {
        const labels = pickerSections(
            {
                files: ['content/book/a.md', 'content/book/b.md'],
                removed: ['content/book/c.md'],
                titles: {
                    'content/book/a.md': 'خاک',
                    'content/book/c.md': 'آب',
                },
            },
            [],
            t,
        ).flatMap(({ items }) =>
            items.map((item) =>
                item.kind === PickerItemKind.File ? item.label : item.title,
            ),
        );

        expect(labels).toEqual(['خاک', 'خاک', 'b.md', 'b.md', 'آب']);
    });

    it('works before the first build', () => {
        expect(
            pickerSections(
                { files: ['content/book/book.yml', 'content/book/a.md'] },
                [],
                t,
            ).map((section) => section.title),
        ).toEqual(['Not in the book', 'For the administrator']);
    });

    it('names its own sections in Persian', () => {
        expect(
            pickerSections(
                { files: ['content/book/book.yml', 'content/book/a.md'] },
                [],
                textIn(Locale.Persian, 'editor'),
            ).map((section) => section.title),
        ).toEqual(['بیرون از کتاب', 'برای مدیر وب‌سایت']);
    });
});
