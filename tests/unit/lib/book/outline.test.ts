import { describe, expect, it } from 'vitest';

import { Severity } from '~/lib/book/checks/Check';
import { parseManifest } from '~/lib/book/manifest';
import { type Bookmark, Outline } from '~/lib/book/outline';
import { PageRange } from '~/lib/book/selector';
import { EntryKind } from '~/lib/book/snapshot';

const MANIFEST_TEXT = `title: راهنمای کاشت در بالکن
contents:
    - part: خاک‌شناسی باغچه‌های شهر
      chapters:
          - planned: سیمای گلدان‌های شهر
          - planned: گلدان‌های یک کوچه
          - planned: true
          - planned: true
          - planned: باغچه‌های همسایه‌ها
    - part: کاشت در بالکن؛ خاک، آب و آفتاب
      chapters:
          - part-2/vision.md
          - part-2/goals.md
          - part-2/principles.md
          - part-2/graduate-profile.md
`;

function manifestFrom(text: string) {
    const { manifest } = parseManifest(text, 'content/book/book.yml');
    if (manifest === null) throw new Error('invalid manifest fixture');
    return manifest;
}

const PAGE_COUNT = 214;

function heading(
    level: number,
    page: number,
    title: string,
    top = 0,
): Bookmark {
    return { level, page, title, top };
}

const bookmarks: readonly Bookmark[] = [
    heading(1, 4, 'بخش نخست: خاک‌شناسی باغچه‌های شهر'),
    heading(2, 5, 'فصل نخست: سیمای گلدان‌های شهر'),
    heading(2, 6, 'فصل دوم: گلدان‌های یک کوچه'),
    heading(2, 7, 'فصل سوم'),
    heading(2, 8, 'فصل چهارم'),
    heading(2, 9, 'فصل پنجم: باغچه‌های همسایه‌ها'),
    heading(1, 10, 'بخش دوم: کاشت در بالکن؛ خاک، آب و آفتاب'),
    heading(2, 11, 'فصل ششم: پشت‌بام سبز'),
    heading(3, 11, 'آغاز فصل', 200),
    heading(4, 11, 'پیش از خرید بذر، باید جای آفتاب را پیدا کرد', 420),
    heading(3, 24, 'سایه و باد', 90),
    heading(2, 40, 'فصل هفتم: برداشت محصول بالکن'),
    heading(3, 41, 'ریحان', 60),
    heading(4, 52, 'چیدن برگ', 310),
    heading(2, 78, 'فصل هشتم: قاعده‌های آبیاری در تابستان'),
    heading(2, 113, 'فصل نهم: باغبان کارآزموده و دفترچه کارهای او'),
    heading(3, 118, 'دفترچه هفته', 75),
];
const real = Outline.fromBookmarks(
    bookmarks,
    manifestFrom(MANIFEST_TEXT),
    PAGE_COUNT,
);

describe('Outline.fromBookmarks on a whole book', () => {
    it('matches the parts and chapters of the manifest without warnings', () => {
        expect(real.warnings).toEqual([]);
        expect(real.outline.parts).toEqual([
            {
                label: 'بخش نخست',
                number: 1,
                page: 4,
                title: 'خاک‌شناسی باغچه‌های شهر',
            },
            {
                label: 'بخش دوم',
                number: 2,
                page: 10,
                title: 'کاشت در بالکن؛ خاک، آب و آفتاب',
            },
        ]);
        expect(
            real.outline.chapters.map((chapter) => [
                chapter.number,
                chapter.label,
                chapter.title,
            ]),
        ).toEqual([
            [1, 'فصل نخست', 'سیمای گلدان‌های شهر'],
            [2, 'فصل دوم', 'گلدان‌های یک کوچه'],
            [3, 'فصل سوم', ''],
            [4, 'فصل چهارم', ''],
            [5, 'فصل پنجم', 'باغچه‌های همسایه‌ها'],
            [6, 'فصل ششم', 'پشت‌بام سبز'],
            [7, 'فصل هفتم', 'برداشت محصول بالکن'],
            [8, 'فصل هشتم', 'قاعده‌های آبیاری در تابستان'],
            [9, 'فصل نهم', 'باغبان کارآزموده و دفترچه کارهای او'],
        ]);
    });

    it('gives every chapter the pages up to the next chapter or part', () => {
        const chapters = real.outline.chapters;

        expect(chapters[0]?.pages).toEqual({ end: 5, start: 5 });
        expect(chapters[4]?.pages).toEqual({ end: 9, start: 9 });
        expect(chapters[5]?.pages).toEqual({ end: 39, start: 11 });
        expect(chapters[8]?.pages).toEqual({ end: 214, start: 113 });
        expect(chapters[5]?.file).toBe('part-2/vision.md');
        expect(chapters[0]?.planned).toBe(true);
        expect(chapters[0]?.file).toBeUndefined();
    });

    it('turns deeper bookmarks into sections with Markdown levels and ids', () => {
        const vision = real.outline.chapters[5];

        expect(vision?.sections).toHaveLength(3);
        expect(vision?.sections[0]).toMatchObject({
            id: 'c6-s1',
            level: 2,
            page: 11,
            title: 'آغاز فصل',
        });
        expect(vision?.sections[1]).toMatchObject({ id: 'c6-s2', level: 3 });
        expect(
            real.outline.chapters.reduce(
                (sum, chapter) => sum + chapter.sections.length,
                0,
            ),
        ).toBe(6);
    });
});

describe('Outline.fromBookmarks when the PDF and the manifest disagree', () => {
    it('warns about chapters the PDF does not have', () => {
        const extra = MANIFEST_TEXT.replace(
            '          - part-2/graduate-profile.md\n',
            '          - part-2/graduate-profile.md\n          - part-2/extra.md\n',
        );

        const { outline, warnings } = Outline.fromBookmarks(
            bookmarks,
            manifestFrom(extra),
            PAGE_COUNT,
        );

        expect(outline.chapters).toHaveLength(9);
        expect(warnings).toEqual([
            {
                message:
                    'The manifest lists 12 parts, chapters and notes but the PDF has 11; check that every chapter and note file has exactly one # heading.',
                severity: Severity.Warning,
            },
        ]);
    });

    it('warns about chapter headings the manifest does not list', () => {
        const fewer = MANIFEST_TEXT.replace(
            '          - part-2/graduate-profile.md\n',
            '',
        );

        const { outline, warnings } = Outline.fromBookmarks(
            bookmarks,
            manifestFrom(fewer),
            PAGE_COUNT,
        );

        expect(outline.chapters).toHaveLength(8);
        expect(warnings[0]?.message).toBe(
            'The PDF has 11 part, chapter and note headings but the manifest lists 10; check that every chapter and note file has exactly one # heading.',
        );
    });
});

describe('Outline.fromBookmarks with standalone chapters and notes', () => {
    const manifest = manifestFrom(`title: کتاب
firstChapter: 0
contents:
    - planned: مبانی
    - part: بخش یک
      chapters:
          - planned: اول
          - one.md
    - note: یادداشت گیاه‌شناختی مستقل
      planned: از خاک تا گلدان
    - six.md
    - part: بخش دو
      chapters:
          - planned: true
`);
    const { outline, warnings } = Outline.fromBookmarks(
        [
            { level: 1, page: 3, title: 'فصل صفر: مبانی', top: 0 },
            { level: 1, page: 4, title: 'بخش نخست: بخش یک', top: 0 },
            { level: 2, page: 5, title: 'فصل نخست: اول', top: 0 },
            { level: 2, page: 6, title: 'فصل دوم: عنوان یک', top: 0 },
            { level: 3, page: 6, title: 'درآمد', top: 300 },
            {
                level: 1,
                page: 8,
                title: 'یادداشت گیاه‌شناختی مستقل: از خاک تا گلدان',
                top: 0,
            },
            { level: 1, page: 9, title: 'فصل سوم: شش', top: 0 },
            { level: 2, page: 10, title: 'بند', top: 100 },
            { level: 3, page: 10, title: 'زیربند', top: 400 },
            { level: 1, page: 12, title: 'بخش دوم: بخش دو', top: 0 },
            { level: 2, page: 13, title: 'فصل چهارم', top: 0 },
        ],
        manifest,
        13,
    );

    it('keeps the book order of parts, standalone chapters and notes', () => {
        expect(warnings).toEqual([]);
        expect(outline.entries).toEqual([
            { kind: EntryKind.Chapter, number: 0 },
            { kind: EntryKind.Part, number: 1 },
            { kind: EntryKind.Note, number: 1 },
            { kind: EntryKind.Chapter, number: 3 },
            { kind: EntryKind.Part, number: 2 },
        ]);
        expect(
            outline.chapters.map(({ label, number, pages, part, title }) => [
                number,
                label,
                part,
                `${pages.start}-${pages.end}`,
                title,
            ]),
        ).toEqual([
            [0, 'فصل صفر', null, '3-3', 'مبانی'],
            [1, 'فصل نخست', 1, '5-5', 'اول'],
            [2, 'فصل دوم', 1, '6-7', 'عنوان یک'],
            [3, 'فصل سوم', null, '9-11', 'شش'],
            [4, 'فصل چهارم', 2, '13-13', ''],
        ]);
        expect(outline.parts.map((part) => [part.label, part.page])).toEqual([
            ['بخش نخست', 4],
            ['بخش دوم', 12],
        ]);
    });

    it('describes notes like chapters, without a number in the text', () => {
        expect(outline.notes).toEqual([
            {
                label: 'یادداشت گیاه‌شناختی مستقل',
                number: 1,
                pages: { end: 8, start: 8 },
                planned: true,
                sections: [],
                title: 'از خاک تا گلدان',
            },
        ]);
    });

    it('gives the sections of a standalone chapter their Markdown levels', () => {
        expect(outline.chapters[3]?.sections).toEqual([
            { id: 'c3-s1', level: 2, page: 10, title: 'بند', top: 100 },
            { id: 'c3-s2', level: 3, page: 10, title: 'زیربند', top: 400 },
        ]);
        expect(outline.chapters[3]?.file).toBe('six.md');
    });

    it('locates notes, standalone chapters and parts', () => {
        expect(outline.locate(8)).toMatchObject({
            chapter: null,
            note: { number: 1 },
            part: null,
        });
        expect(outline.locate(10)).toMatchObject({
            chapter: { number: 3 },
            note: null,
            part: null,
            section: { id: 'c3-s2' },
        });
        expect(outline.locate(4)).toMatchObject({
            chapter: null,
            part: { number: 1 },
        });
        expect(outline.locate(6)).toMatchObject({
            chapter: { number: 2 },
            part: { number: 1 },
        });
    });

    it('navigates to chapter zero', () => {
        expect(outline.chapterPages(0)).toEqual(new PageRange(3, 3));
        expect(outline.chapterNumbers()).toEqual([0, 1, 2, 3, 4]);
    });

    it('navigates to notes by their number', () => {
        expect(outline.noteNumbers()).toEqual([1]);
        expect(outline.notePages(1)).toEqual(new PageRange(8, 8));
        expect(outline.notePages(2)).toBeNull();
    });
});

describe('Outline.locate', () => {
    const { outline } = real;

    it('finds the part, chapter and section shown on a page', () => {
        const location = outline.locate(11);

        expect(location.part?.number).toBe(2);
        expect(location.chapter?.number).toBe(6);
        expect(location.section?.title).toBe(
            'پیش از خرید بذر، باید جای آفتاب را پیدا کرد',
        );
    });

    it('finds nothing before the first part', () => {
        expect(outline.locate(1)).toEqual({
            chapter: null,
            note: null,
            part: null,
            section: null,
        });
    });

    it('finds the chapter but no section on a planned chapter page', () => {
        expect(outline.locate(7)).toMatchObject({
            chapter: { number: 3 },
            part: { number: 1 },
            section: null,
        });
    });
});

describe('Outline navigation', () => {
    it('gives the pages of a chapter and the chapter numbers', () => {
        expect(real.outline.chapterPages(7)).toEqual(new PageRange(40, 77));
        expect(real.outline.chapterPages(42)).toBeNull();
        expect(real.outline.chapterNumbers()).toEqual([
            1, 2, 3, 4, 5, 6, 7, 8, 9,
        ]);
    });

    it('can be rebuilt from a snapshot', () => {
        const rebuilt = Outline.fromSnapshot({
            book: { pageCount: real.outline.pageCount },
            chapters: real.outline.chapters,
            entries: real.outline.entries,
            notes: real.outline.notes,
            parts: real.outline.parts,
        });

        expect(rebuilt.locate(120)).toEqual(real.outline.locate(120));
    });
});
