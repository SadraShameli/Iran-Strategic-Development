import { describe, expect, it } from 'vitest';
import { shownIn } from '~tests/stubs/shownIn';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { chapterLabel, partLabel } from '~/lib/book/labels';
import { ownLabel, ownTitle } from '~/lib/book/translations';
import { Locale } from '~/lib/i18n/Locale';

const PLAIN = sampleSnapshot();
const TRANSLATED = {
    ...PLAIN,
    book: {
        ...PLAIN.book,
        subtitles: { en: 'A guide' },
        titles: { en: 'Gardening in the city', nl: 'Tuinieren in de stad' },
        volumes: { nl: 'Deel een' },
    },
    chapters: PLAIN.chapters.map((chapter) =>
        chapter.number === 6
            ? { ...chapter, titles: { en: 'A green roof' } }
            : chapter,
    ),
    notes: PLAIN.notes.map((note) => ({
        ...note,
        labels: { en: 'Botanical note' },
        titles: { nl: 'Van grond tot pot' },
    })),
    parts: PLAIN.parts.map((part) => ({
        ...part,
        titles: { en: `Part title ${String(part.number)}` },
    })),
};

describe('shownBook', () => {
    it.each([
        [Locale.English, ['Chapter 0', 'Chapter 1'], ['Part 1', 'Part 2']],
        [Locale.Dutch, ['Hoofdstuk 0', 'Hoofdstuk 1'], ['Deel 1', 'Deel 2']],
        [Locale.Persian, ['فصل صفر', 'فصل نخست'], ['بخش نخست', 'بخش دوم']],
    ])('numbers chapters and parts in %s', (locale, chapters, parts) => {
        const shown = shownIn(locale, PLAIN);

        expect(shown.chapters.slice(0, 2).map(({ label }) => label)).toEqual(
            chapters,
        );
        expect(shown.parts.map(({ label }) => label)).toEqual(parts);
    });

    it('writes on a Persian page exactly the labels of the book', () => {
        const numbers = Array.from({ length: 120 }, (_, number) => number);
        const [chapter] = PLAIN.chapters;
        const [part] = PLAIN.parts;
        if (!chapter || !part) throw new Error('no chapter or part');
        const shown = shownIn(Locale.Persian, {
            ...PLAIN,
            chapters: numbers.map((number) => ({ ...chapter, number })),
            parts: numbers.map((number) => ({ ...part, number })),
        });

        expect(shown.chapters.map(({ label }) => label)).toEqual(
            numbers.map(chapterLabel),
        );
        expect(shown.parts.map(({ label }) => label)).toEqual(
            numbers.map(partLabel),
        );
    });

    it('shows a translation where there is one, and the Persian title elsewhere', () => {
        const english = shownIn(Locale.English, TRANSLATED);
        const dutch = shownIn(Locale.Dutch, TRANSLATED);

        expect(english.book).toMatchObject({
            subtitle: 'A guide',
            title: 'Gardening in the city',
            volume: 'جلد نخست',
        });
        expect(dutch.book).toMatchObject({
            subtitle: 'راهنمای باغچه‌های کوچک',
            title: 'Tuinieren in de stad',
            volume: 'Deel een',
        });
        expect(english.chapters.map(({ title }) => title)).toEqual([
            'پیش از کاشت',
            'سیمای باغچه‌های شهر',
            'A green roof',
            'برداشت محصول',
        ]);
        expect(english.notes[0]).toMatchObject({
            label: 'Botanical note',
            title: 'از خاک شهر تا انتخاب گلدان',
        });
        expect(dutch.notes[0]).toMatchObject({
            label: 'یادداشت گیاه‌شناختی',
            title: 'Van grond tot pot',
        });
    });

    it.each([Locale.Dutch, Locale.English, Locale.Persian])(
        'still knows the names of the book itself in %s',
        (locale) => {
            const shown = shownIn(locale, TRANSLATED);

            for (const kind of ['chapters', 'notes', 'parts'] as const) {
                expect(shown[kind].map(ownTitle)).toEqual(
                    PLAIN[kind].map(({ title }) => title),
                );
                expect(shown[kind].map(ownLabel)).toEqual(
                    PLAIN[kind].map(({ label }) => label),
                );
            }
        },
    );

    it('leaves headings and texts of the book as they are', () => {
        const shown = shownIn(Locale.English, TRANSLATED);

        expect(shown.blocks).toBe(TRANSLATED.blocks);
        expect(shown.chapters[2]?.sections).toBe(
            TRANSLATED.chapters[2]?.sections,
        );
    });
});
