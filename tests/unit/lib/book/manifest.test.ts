import { describe, expect, it } from 'vitest';

import { Severity } from '~/lib/book/checks/Check';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import {
    manifestChapters,
    manifestNotes,
    manifestParts,
    parseManifest,
    writtenEntries,
} from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';

const FILE = 'content/book/book.yml';

const SEED = `title: دفترچه باغبان شهری
volume: جلد نخست
subtitle: راهنمای کاشت در بالکن
firstChapter: 0
contents:
    - planned: پیش از کاشت
    - part: خاک‌شناسی باغچه‌های شهر
      chapters:
          - planned: سیمای گلدان‌های شهر
          - planned: true
    - note: یادداشت گیاه‌شناختی مستقل
      planned: از خاک شهر تا انتخاب گلدان
    - part-2/comparative.md
    - part: مقصد باغبان
      chapters:
          - part-2/vision.md
          - part-2/goals.md
    - note: یادداشت پایانی
      file: notes/closing.md
`;

function issuesOf(text: string) {
    return parseManifest(text, FILE).issues;
}

function manifestOf(text: string) {
    const { issues, manifest } = parseManifest(text, FILE);
    if (manifest === null) {
        throw new Error(issues.map((issue) => issue.message).join('\n'));
    }
    return manifest;
}

describe('parseManifest', () => {
    it('keeps parts, standalone chapters and notes in book order, numbering chapters across the book', () => {
        const { issues, manifest } = parseManifest(SEED, FILE);

        expect(issues).toEqual([]);
        expect(manifest).toEqual({
            entries: [
                {
                    kind: EntryKind.Chapter,
                    number: 0,
                    part: null,
                    planned: true,
                    title: 'پیش از کاشت',
                },
                {
                    chapters: [
                        {
                            kind: EntryKind.Chapter,
                            number: 1,
                            part: 1,
                            planned: true,
                            title: 'سیمای گلدان‌های شهر',
                        },
                        {
                            kind: EntryKind.Chapter,
                            number: 2,
                            part: 1,
                            planned: true,
                            title: null,
                        },
                    ],
                    kind: EntryKind.Part,
                    number: 1,
                    title: 'خاک‌شناسی باغچه‌های شهر',
                },
                {
                    kind: EntryKind.Note,
                    label: 'یادداشت گیاه‌شناختی مستقل',
                    number: 1,
                    planned: true,
                    title: 'از خاک شهر تا انتخاب گلدان',
                },
                {
                    file: 'part-2/comparative.md',
                    kind: EntryKind.Chapter,
                    number: 3,
                    part: null,
                    planned: false,
                },
                {
                    chapters: [
                        {
                            file: 'part-2/vision.md',
                            kind: EntryKind.Chapter,
                            number: 4,
                            part: 2,
                            planned: false,
                        },
                        {
                            file: 'part-2/goals.md',
                            kind: EntryKind.Chapter,
                            number: 5,
                            part: 2,
                            planned: false,
                        },
                    ],
                    kind: EntryKind.Part,
                    number: 2,
                    title: 'مقصد باغبان',
                },
                {
                    file: 'notes/closing.md',
                    kind: EntryKind.Note,
                    label: 'یادداشت پایانی',
                    number: 2,
                    planned: false,
                },
            ],
            subtitle: 'راهنمای کاشت در بالکن',
            title: 'دفترچه باغبان شهری',
            volume: 'جلد نخست',
        });
    });

    it('starts at chapter one and leaves out the subtitle and volume unless given', () => {
        const manifest = manifestOf(
            SEED.replaceAll(/^(?:volume|subtitle|firstChapter):.*\n/gmu, ''),
        );

        expect(manifest.subtitle).toBeNull();
        expect(manifest.volume).toBeNull();
        expect(
            manifestChapters(manifest).map((chapter) => chapter.number),
        ).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('allows a part that has no chapters yet', () => {
        const manifest = manifestOf(
            SEED.replace(
                / {6}chapters:\n {10}- part-2\/vision.md\n {10}- part-2\/goals.md\n/u,
                '      chapters: []\n',
            ),
        );

        expect(manifestParts(manifest)[1]?.chapters).toEqual([]);
    });

    it('reports a YAML syntax error with its line', () => {
        expect(
            issuesOf('title: کتاب\ntitle: کتاب دیگر\ncontents: []\n'),
        ).toMatchObject([{ file: FILE, line: 2, severity: Severity.Error }]);
    });

    it.each([
        ['a missing title', SEED.replace(/^title:.*\n/mu, ''), 1, 'title'],
        [
            'a chapter that is not Markdown',
            SEED.replace('part-2/goals.md', 'part-2/goals.docx'),
            17,
            'contents.4.chapters.1',
        ],
        [
            'a path that leaves content/book',
            SEED.replace('part-2/goals.md', '../secrets.md'),
            17,
            'contents.4.chapters.1',
        ],
        [
            'an absolute path',
            SEED.replace('part-2/goals.md', '/etc/book.md'),
            17,
            'contents.4.chapters.1',
        ],
        [
            'planned: false',
            SEED.replace('planned: true', 'planned: false'),
            10,
            'contents.1.chapters.1',
        ],
        [
            'a note that is both planned and written',
            SEED.replace(
                '      file: notes/closing.md\n',
                '      file: notes/closing.md\n      planned: true\n',
            ),
            18,
            'contents.5: A note needs either planned: or file:, not both',
        ],
        [
            'a note that is neither planned nor written',
            SEED.replace('      file: notes/closing.md\n', ''),
            18,
            'contents.5: A note needs either planned: or file:, not both',
        ],
        [
            'an entry of no known form',
            SEED.replace('    - part-2/comparative.md\n', '    - 42\n'),
            13,
            'contents.3: An entry is a chapter file',
        ],
        [
            'a negative first chapter',
            SEED.replace('firstChapter: 0', 'firstChapter: -1'),
            4,
            'firstChapter',
        ],
        ['an unknown key', SEED.replace('subtitle:', 'subtitel:'), 1, ''],
    ])('reports %s with its line', (_, text, line, message) => {
        const issues = issuesOf(text);

        expect(issues.length).toBeGreaterThan(0);
        expect(issues[0]).toMatchObject({
            file: FILE,
            line,
            severity: Severity.Error,
        });
        expect(issues[0]?.message).toContain(message);
    });

    it('reports a file listed twice, also between a chapter and a note', () => {
        expect(
            issuesOf(SEED.replace('notes/closing.md', 'part-2/vision.md')),
        ).toMatchObject([
            {
                file: FILE,
                line: 19,
                message:
                    'contents.5.file: part-2/vision.md is listed more than once',
            },
        ]);
    });

    it('reports an empty file', () => {
        expect(issuesOf('')).toMatchObject([
            { file: FILE, severity: Severity.Error },
        ]);
    });
});

describe('manifest helpers', () => {
    it('list the chapters, parts and notes in book order, and every written file', () => {
        const manifest = manifestOf(SEED);

        expect(
            manifestChapters(manifest).map((chapter) => chapter.number),
        ).toEqual([0, 1, 2, 3, 4, 5]);
        expect(manifestParts(manifest).map((part) => part.title)).toEqual([
            'خاک‌شناسی باغچه‌های شهر',
            'مقصد باغبان',
        ]);
        expect(manifestNotes(manifest).map((note) => note.label)).toEqual([
            'یادداشت گیاه‌شناختی مستقل',
            'یادداشت پایانی',
        ]);
        expect(writtenEntries(manifest).map((entry) => entry.file)).toEqual([
            'part-2/comparative.md',
            'part-2/vision.md',
            'part-2/goals.md',
            'notes/closing.md',
        ]);
    });
});

describe('translated names', () => {
    const TRANSLATED = `title: باغ
titles: { en: Garden, nl: Tuin }
subtitle: راهنما
subtitles: { en: Guide }
volume: جلد نخست
volumes: { nl: Deel een }
contents:
    - file: soil.md
      titles: { en: Soil }
    - part: آب
      titles: { en: Water, nl: Water }
      chapters:
          - file: part-1/rain.md
            titles: { nl: Regen }
          - planned: جوی
            titles: { en: Streams }
          - part-1/well.md
    - note: یادداشت
      labels: { en: Note }
      file: note.md
      titles: { en: Method }
`;

    it('belong to the entry they translate', () => {
        const manifest = manifestOf(TRANSLATED);

        expect(manifest).toMatchObject({
            subtitles: { en: 'Guide' },
            titles: { en: 'Garden', nl: 'Tuin' },
            volumes: { nl: 'Deel een' },
        });
        expect(manifestChapters(manifest)).toMatchObject([
            { file: 'soil.md', titles: { en: 'Soil' } },
            { file: 'part-1/rain.md', titles: { nl: 'Regen' } },
            { planned: true, title: 'جوی', titles: { en: 'Streams' } },
            { file: 'part-1/well.md' },
        ]);
        expect(manifestParts(manifest)[0]?.titles).toEqual({
            en: 'Water',
            nl: 'Water',
        });
        expect(manifestNotes(manifest)[0]).toMatchObject({
            labels: { en: 'Note' },
            titles: { en: 'Method' },
        });
    });

    it('change nothing in a book that has none', () => {
        const chapters = manifestChapters(manifestOf(SEED));

        expect(chapters.map(({ titles }) => titles)).toEqual(
            chapters.map(() => undefined),
        );
    });

    it.each([
        ['titles: { de: Garten }', ManifestIssueCode.FieldUnknown],
        ['titles: { en: "" }', ManifestIssueCode.FieldEmpty],
        ['titles: Garden', ManifestIssueCode.FieldWrong],
    ])('are checked where they stand: %s', (titles, variant) => {
        for (const text of [
            `title: باغ\n${titles}\ncontents: [a.md]`,
            `title: باغ\ncontents:\n    - file: a.md\n      ${titles}`,
            `title: باغ\ncontents:\n    - part: خاک\n      chapters:\n          - file: a.md\n            ${titles}`,
            `title: باغ\ncontents:\n    - note: آب\n      file: a.md\n      ${titles}`,
        ]) {
            const issues = issuesOf(text);

            expect(issues.map(({ detail }) => detail?.variant)).toEqual([
                variant,
            ]);
            expect(issues[0]?.line).toBe(
                text.split('\n').findIndex((line) => line.includes(titles)) + 1,
            );
        }
    });

    it('do not hide a text that is listed twice', () => {
        const [issue] = issuesOf(
            'title: باغ\ncontents:\n    - a.md\n    - { file: a.md, titles: { en: A } }',
        );

        expect(issue?.detail).toEqual({
            values: { file: 'a.md' },
            variant: ManifestIssueCode.FileRepeated,
        });
        expect(issue?.line).toBe(4);
    });
});
