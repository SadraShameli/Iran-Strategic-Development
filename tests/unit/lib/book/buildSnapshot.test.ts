import { describe, expect, it } from 'vitest';

import { buildSnapshot, type SnapshotInput } from '~/lib/book/buildSnapshot';
import { Severity } from '~/lib/book/checks/Check';
import { parseManifest } from '~/lib/book/manifest';
import { BlockKind, BuildState, EntryKind } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

const MANIFEST = `title: کتاب آزمایشی
subtitle: زیرعنوان
contents:
    - part: بخش آغاز
      chapters:
          - planned: true
    - part: بخش اصلی
      chapters:
          - part-2/one.md
          - part-2/two.md
`;

const ONE = `# فصل یکم آزمایشی

درآمد پیش از هر بخش.

## بخش الف

متن الف با دو جمله.

- مورد یک
- مورد دو

### زیر الف

> گزاره کلیدی

## بخش ب

| ستون | مقدار |
|---|---|
| یک | دو |
`;

const TWO = `# فصل دوم آزمایشی

تنها پاراگراف.
`;

const BUILD = {
    diagnostics: [],
    durationMs: 120,
    finishedAt: '2026-10-10T08:00:00.000Z',
    state: BuildState.Succeeded,
};

function input(overrides: Partial<SnapshotInput> = {}): SnapshotInput {
    const { manifest } = parseManifest(MANIFEST, 'content/book/book.yml');
    if (manifest === null) throw new Error('invalid manifest fixture');
    return {
        build: BUILD,
        builtAt: '2026-10-10T08:00:00.000Z',
        chapterSources: new Map([
            ['part-2/one.md', ONE],
            ['part-2/two.md', TWO],
        ]),
        contentDirectory: 'content/book',
        contentFiles: [
            'content/book/part-2/one.md',
            'content/book/part-2/two.md',
        ],
        manifest,
        manifestSha: 'c'.repeat(64),
        modifiedAt: new Map(),
        pdf: {
            bookmarks: [
                { level: 1, page: 3, title: 'بخش نخست: بخش آغاز', top: 200 },
                { level: 2, page: 4, title: 'فصل نخست', top: 120 },
                { level: 1, page: 5, title: 'بخش دوم: بخش اصلی', top: 200 },
                {
                    level: 2,
                    page: 6,
                    title: 'فصل دوم: فصل یکم آزمایشی',
                    top: 120,
                },
                { level: 3, page: 6, title: 'بخش الف', top: 400 },
                { level: 4, page: 7, title: 'زیر الف', top: 90 },
                { level: 3, page: 9, title: 'بخش ب', top: 300 },
                {
                    level: 2,
                    page: 10,
                    title: 'فصل سوم: فصل دوم آزمایشی',
                    top: 120,
                },
            ],
            pageCount: 10,
            pageLabels: ['۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '۱۰'],
        },
        version: 'b'.repeat(64),
        ...overrides,
    };
}

describe('buildSnapshot', () => {
    const { snapshot, warnings } = buildSnapshot(input());

    it('produces a snapshot that satisfies the schema, without warnings', () => {
        expect(warnings).toEqual([]);
        expect(bookSnapshotSchema.parse(snapshot)).toEqual(snapshot);
        expect(snapshot.version).toBe('b'.repeat(64));
        expect(snapshot.manifestSha).toBe('c'.repeat(64));
        expect(snapshot.book).toEqual({
            pageCount: 10,
            pageLabels: ['۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '۱۰'],
            subtitle: 'زیرعنوان',
            title: 'کتاب آزمایشی',
        });
    });

    it('describes planned and written chapters with their files and words', () => {
        expect(
            snapshot.chapters.map(
                ({ file, label, number, pages, planned, title, words }) => ({
                    file,
                    label,
                    number,
                    pages,
                    planned,
                    title,
                    words,
                }),
            ),
        ).toEqual([
            {
                file: undefined,
                label: 'فصل نخست',
                number: 1,
                pages: { end: 4, start: 4 },
                planned: true,
                title: '',
                words: 0,
            },
            {
                file: 'content/book/part-2/one.md',
                label: 'فصل دوم',
                number: 2,
                pages: { end: 9, start: 6 },
                planned: false,
                title: 'فصل یکم آزمایشی',
                words: 29,
            },
            {
                file: 'content/book/part-2/two.md',
                label: 'فصل سوم',
                number: 3,
                pages: { end: 10, start: 10 },
                planned: false,
                title: 'فصل دوم آزمایشی',
                words: 5,
            },
        ]);
    });

    it('places every block in its section with the pages it can be on', () => {
        expect(
            snapshot.blocks
                .filter((block) => block.chapter === 2)
                .map(({ id, kind, line, pages, sectionId, text }) => [
                    id,
                    kind,
                    line,
                    sectionId,
                    pages,
                    text,
                ]),
        ).toEqual([
            [
                'c2-b1',
                BlockKind.Heading,
                1,
                null,
                { end: 6, start: 6 },
                'فصل یکم آزمایشی',
            ],
            [
                'c2-b2',
                BlockKind.Paragraph,
                3,
                null,
                { end: 6, start: 6 },
                'درآمد پیش از هر بخش.',
            ],
            [
                'c2-b3',
                BlockKind.Heading,
                5,
                'c2-s1',
                { end: 6, start: 6 },
                'بخش الف',
            ],
            [
                'c2-b4',
                BlockKind.Paragraph,
                7,
                'c2-s1',
                { end: 7, start: 6 },
                'متن الف با دو جمله.',
            ],
            [
                'c2-b5',
                BlockKind.ListItem,
                9,
                'c2-s1',
                { end: 7, start: 6 },
                'مورد یک',
            ],
            [
                'c2-b6',
                BlockKind.ListItem,
                10,
                'c2-s1',
                { end: 7, start: 6 },
                'مورد دو',
            ],
            [
                'c2-b7',
                BlockKind.Heading,
                12,
                'c2-s2',
                { end: 7, start: 7 },
                'زیر الف',
            ],
            [
                'c2-b8',
                BlockKind.Quote,
                14,
                'c2-s2',
                { end: 9, start: 7 },
                'گزاره کلیدی',
            ],
            [
                'c2-b9',
                BlockKind.Heading,
                16,
                'c2-s3',
                { end: 9, start: 9 },
                'بخش ب',
            ],
            [
                'c2-b10',
                BlockKind.TableRow,
                18,
                'c2-s3',
                { end: 9, start: 9 },
                'ستون | مقدار',
            ],
            [
                'c2-b11',
                BlockKind.TableRow,
                20,
                'c2-s3',
                { end: 9, start: 9 },
                'یک | دو',
            ],
        ]);
    });

    it('leaves thematic breaks out of the snapshot without shifting block ids', () => {
        const one = ONE.replace('## بخش ب', '---\n\n## بخش ب');
        const chapterSources = new Map([
            ['part-2/one.md', one],
            ['part-2/two.md', `***\n\n${TWO}`],
        ]);
        const withBreaks = buildSnapshot(input({ chapterSources })).snapshot;
        const shape = (blocks: typeof snapshot.blocks) =>
            blocks.map(({ id, kind, pages, sectionId, text }) => [
                id,
                kind,
                pages,
                sectionId,
                text,
            ]);

        expect(shape(withBreaks.blocks)).toEqual(shape(snapshot.blocks));
        expect(withBreaks.stats).toEqual(snapshot.stats);
    });

    it('places standalone chapters and notes in book order, with their own blocks', () => {
        const { manifest } = parseManifest(
            `title: دفترچه باغبان شهری
volume: جلد نخست
firstChapter: 0
contents:
    - part-2/two.md
    - note: یادداشت گیاه‌شناختی مستقل
      file: notes/method.md
    - part: بخش اصلی
      chapters:
          - part-2/one.md
`,
            'content/book/book.yml',
        );
        if (manifest === null) throw new Error('invalid manifest fixture');
        const result = buildSnapshot(
            input({
                chapterSources: new Map([
                    ['notes/method.md', '# از خاک تا گلدان\n\nروش.\n'],
                    ['part-2/one.md', ONE],
                    ['part-2/two.md', TWO],
                ]),
                manifest,
                pdf: {
                    bookmarks: [
                        {
                            level: 1,
                            page: 3,
                            title: 'فصل صفر: فصل دوم آزمایشی',
                            top: 120,
                        },
                        {
                            level: 1,
                            page: 4,
                            title: 'یادداشت گیاه‌شناختی مستقل: از خاک تا گلدان',
                            top: 120,
                        },
                        {
                            level: 1,
                            page: 5,
                            title: 'بخش نخست: بخش اصلی',
                            top: 200,
                        },
                        {
                            level: 2,
                            page: 6,
                            title: 'فصل نخست: فصل یکم آزمایشی',
                            top: 120,
                        },
                        { level: 3, page: 6, title: 'بخش الف', top: 400 },
                        { level: 4, page: 7, title: 'زیر الف', top: 90 },
                        { level: 3, page: 9, title: 'بخش ب', top: 300 },
                    ],
                    pageCount: 10,
                    pageLabels: [],
                },
            }),
        );
        const { snapshot: book } = result;

        expect(result.warnings).toEqual([]);
        expect(bookSnapshotSchema.parse(book)).toEqual(book);
        expect(book.book.volume).toBe('جلد نخست');
        expect(book.entries).toEqual([
            { kind: EntryKind.Chapter, number: 0 },
            { kind: EntryKind.Note, number: 1 },
            { kind: EntryKind.Part, number: 1 },
        ]);
        expect(
            book.chapters.map((chapter) => [chapter.number, chapter.part]),
        ).toEqual([
            [0, null],
            [1, 1],
        ]);
        expect(book.notes).toMatchObject([
            {
                file: 'content/book/notes/method.md',
                label: 'یادداشت گیاه‌شناختی مستقل',
                pages: { end: 4, start: 4 },
                title: 'از خاک تا گلدان',
                words: 5,
            },
        ]);
        expect(
            book.blocks.map((block) => [block.id, block.chapter, block.note]),
        ).toEqual([
            ['c0-b1', 0, null],
            ['c0-b2', 0, null],
            ['n1-b1', null, 1],
            ['n1-b2', null, 1],
            ...Array.from({ length: 11 }, (_, index) => [
                `c1-b${index + 1}`,
                1,
                null,
            ]),
        ]);
        expect(book.stats).toMatchObject({
            chapters: 2,
            notes: 1,
            plannedChapters: 0,
        });
    });

    it('runs the book checks on the Markdown it read and dates every written file', () => {
        const { snapshot: checked } = buildSnapshot(
            input({
                chapterSources: new Map([
                    ['part-2/one.md', `${ONE}\nفصل نهم را ببینید.\n`],
                    ['part-2/two.md', TWO],
                ]),
                contentFiles: [
                    'content/book/part-2/one.md',
                    'content/book/part-2/two.md',
                    'content/book/drafts/idea.md',
                ],
                modifiedAt: new Map([
                    ['part-2/one.md', '2026-10-10T07:00:00.000Z'],
                    ['part-2/two.md', '2026-10-10T07:30:00.000Z'],
                ]),
            }),
        );

        expect(checked.checks).toEqual([
            {
                code: 'orphan-chapter-file',
                file: 'content/book/drafts/idea.md',
                message:
                    'is not listed in book.yml, so it is not part of the book',
                severity: Severity.Warning,
            },
            ...['one', 'two'].map((name) => ({
                code: 'manual-chapter-label',
                file: `content/book/part-2/${name}.md`,
                line: 1,
                message:
                    'starts with a chapter label; labels like «فصل ششم» are added automatically, so write only the title',
                severity: Severity.Error,
            })),
            {
                code: 'chapter-reference',
                detail: {
                    values: { number: 9, reference: 'فصل نهم' },
                    variant: 'reference-to-no-chapter',
                },
                file: 'content/book/part-2/one.md',
                line: 22,
                message: 'mentions «فصل نهم», but the book has no chapter 9',
                severity: Severity.Warning,
            },
        ]);
        expect(checked.chapters.map((chapter) => chapter.modifiedAt)).toEqual([
            undefined,
            '2026-10-10T07:00:00.000Z',
            '2026-10-10T07:30:00.000Z',
        ]);
    });

    it('sums the statistics of the whole book', () => {
        expect(snapshot.stats).toEqual({
            chapters: 3,
            characters: snapshot.blocks.reduce(
                (sum, block) => sum + block.text.length,
                0,
            ),
            notes: 0,
            plannedChapters: 1,
            sections: 3,
            words: 34,
        });
        expect(snapshot.parts.map((part) => [part.label, part.page])).toEqual([
            ['بخش نخست', 3],
            ['بخش دوم', 5],
        ]);
    });

    it('warns when a chapter has a different number of sections than the PDF', () => {
        const result = buildSnapshot(
            input({
                chapterSources: new Map([
                    ['part-2/one.md', `${ONE}\n## بخش اضافه\n`],
                    ['part-2/two.md', TWO],
                ]),
            }),
        );

        expect(result.warnings).toEqual([
            {
                file: 'content/book/part-2/one.md',
                message:
                    'This chapter has 4 headings but the PDF shows 3; the pages of its blocks are approximate.',
                severity: Severity.Warning,
            },
        ]);
        expect(bookSnapshotSchema.safeParse(result.snapshot).success).toBe(
            true,
        );
    });

    it('warns about a chapter whose Markdown could not be read', () => {
        const result = buildSnapshot(
            input({ chapterSources: new Map([['part-2/one.md', ONE]]) }),
        );

        expect(result.warnings).toEqual([
            {
                file: 'content/book/part-2/two.md',
                message:
                    'The text of this chapter was not available for the snapshot.',
                severity: Severity.Warning,
            },
        ]);
        expect(result.snapshot.chapters[2]?.words).toBe(0);
    });
});
