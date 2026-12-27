import { describe, expect, it } from 'vitest';
import { shownIn } from '~tests/stubs/shownIn';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { withoutDirectionMarks } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { placeOrder, placeText } from '~/lib/i18n/placeText';
import { textIn } from '~/lib/i18n/textIn';

const VISION = 'content/book/part-2/vision.md';
const MANIFEST = 'content/book/book.yml';
const BOOK = sampleSnapshot();

function placeIn(locale: Locale, file: string, line?: number): string {
    const format = new LocaleFormat(locale, textIn(locale, 'common.format'));
    const t = textIn(locale, 'checks');
    const text = placeText({ file, line }, shownIn(locale, BOOK), {
        format,
        t,
    });
    return withoutDirectionMarks(text);
}

describe('placeText', () => {
    it('names the chapter and the line as the reader knows them', () => {
        expect(placeIn(Locale.Persian, VISION, 991)).toBe('فصل ششم، سطر ۹۹۱');
        expect(placeIn(Locale.English, VISION, 991)).toBe(
            'Chapter 6, line 991',
        );
        expect(placeIn(Locale.Dutch, VISION, 991)).toBe(
            'Hoofdstuk 6, regel 991',
        );
        expect(placeIn(Locale.English, VISION)).toBe('Chapter 6');
    });

    it('names a note by its title and the list of chapters by its name', () => {
        const [note] = BOOK.notes;
        if (note?.file === undefined) throw new Error('no note');

        expect(placeIn(Locale.English, note.file, 2)).toBe(
            `Note “${note.title}”, line 2`,
        );
        expect(placeIn(Locale.Persian, MANIFEST, 4)).toBe('ترتیب کتاب، سطر ۴');
    });

    it('tells two texts outside the book apart, without the file name ending', () => {
        expect(placeIn(Locale.English, 'content/book/part-1/draft.md')).toBe(
            'Text “part-1/draft”',
        );
        expect(placeIn(Locale.English, 'content/book/part-2/draft.md')).toBe(
            'Text “part-2/draft”',
        );
    });
});

describe('placeOrder', () => {
    it('follows the book: its order first, then chapters, then the rest', () => {
        const files = [
            'content/book/draft.md',
            VISION,
            BOOK.notes[0]?.file ?? '',
            MANIFEST,
        ];

        expect(
            files.toSorted((a, b) => placeOrder(a, BOOK) - placeOrder(b, BOOK)),
        ).toEqual([MANIFEST, BOOK.notes[0]?.file, VISION, files[0]]);
    });
});
