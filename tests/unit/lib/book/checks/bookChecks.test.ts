import { describe, expect, it } from 'vitest';

import { HALF_SPACE } from '~/lib/book/characters';
import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { BOOK_CHECKS, type BookUnderCheck } from '~/lib/book/checks/bookChecks';
import { Severity } from '~/lib/book/checks/Check';
import { parseManifest } from '~/lib/book/manifest';

const MANIFEST = `title: کتاب
contents:
    - part: بخش
      chapters:
          - planned: true
          - part-2/vision.md
          - part-2/missing.md
`;

const CLEAN =
    '# پشت‌بام ایران ۱۴۵۰\n\nمتن پاکیزه.\n\n## بخش\n\n> گزاره کلیدی ↔ ✓\n';

function book(
    texts: Partial<Record<string, null | string>> = {},
    extraFiles: string[] = [],
): BookUnderCheck {
    const { manifest } = parseManifest(MANIFEST, 'content/book/book.yml');
    if (manifest === null) throw new Error('invalid manifest fixture');
    const chapters = [
        {
            file: 'content/book/part-2/vision.md',
            text: texts['content/book/part-2/vision.md'] ?? CLEAN,
        },
        {
            file: 'content/book/part-2/missing.md',
            text: texts['content/book/part-2/missing.md'] ?? null,
        },
    ];
    return {
        chapters,
        contentFiles: [
            ...chapters
                .filter((chapter) => chapter.text !== null)
                .map((chapter) => chapter.file),
            ...extraFiles,
        ],
        manifest,
        manifestFile: 'content/book/book.yml',
    };
}

function findingsOf(subject: BookUnderCheck, code: BookCheckCode) {
    return BOOK_CHECKS.run(subject)
        .filter((finding) => finding.code === code)
        .map(({ file, line, message, severity }) => ({
            file,
            line,
            message,
            severity,
        }));
}

const VISION = 'content/book/part-2/vision.md';

describe('book checks', () => {
    it('finds nothing wrong in a clean chapter, apart from the missing file', () => {
        expect(BOOK_CHECKS.run(book()).map((finding) => finding.code)).toEqual([
            BookCheckCode.ManifestFilesExist,
        ]);
    });

    it('reports a chapter listed in book.yml that does not exist', () => {
        expect(findingsOf(book(), BookCheckCode.ManifestFilesExist)).toEqual([
            {
                file: 'content/book/book.yml',
                line: undefined,
                message:
                    'lists part-2/missing.md, but content/book/part-2/missing.md does not exist',
                severity: Severity.Error,
            },
        ]);
    });

    it('checks the files of notes like chapters', () => {
        const { manifest } = parseManifest(
            `title: کتاب
contents:
    - note: یادداشت گیاه‌شناختی مستقل
      file: notes/method.md
    - notes/missing-note.md
`,
            'content/book/book.yml',
        );
        if (manifest === null) throw new Error('invalid manifest fixture');
        const subject: BookUnderCheck = {
            chapters: [
                { file: 'content/book/notes/method.md', text: 'بدون عنوان\n' },
                { file: 'content/book/notes/missing-note.md', text: null },
            ],
            contentFiles: ['content/book/notes/method.md'],
            manifest,
            manifestFile: 'content/book/book.yml',
        };

        expect(
            BOOK_CHECKS.run(subject).map(({ code, file }) => [code, file]),
        ).toEqual([
            [BookCheckCode.ManifestFilesExist, 'content/book/book.yml'],
            [
                BookCheckCode.SingleChapterHeading,
                'content/book/notes/method.md',
            ],
        ]);
    });

    it('reports a Markdown file that is not part of the book', () => {
        expect(
            findingsOf(
                book({}, ['content/book/part-2/draft.md']),
                BookCheckCode.OrphanChapterFile,
            ),
        ).toEqual([
            {
                file: 'content/book/part-2/draft.md',
                line: undefined,
                message:
                    'is not listed in book.yml, so it is not part of the book',
                severity: Severity.Warning,
            },
        ]);
    });

    it.each([
        [
            'no heading at all',
            'متن بدون عنوان.\n',
            1,
            'must start with one # heading that holds the chapter title',
        ],
        [
            'text before the heading',
            'مقدمه\n\n# عنوان\n',
            1,
            'must start with one # heading that holds the chapter title',
        ],
        [
            'a second # heading',
            '# عنوان\n\nمتن\n\n# عنوان دیگر\n',
            5,
            'has a second # heading; use ## for sections',
        ],
    ])('reports %s', (_, text, line, message) => {
        expect(
            findingsOf(
                book({ [VISION]: text }),
                BookCheckCode.SingleChapterHeading,
            ),
        ).toEqual([{ file: VISION, line, message, severity: Severity.Error }]);
    });

    it('lets a thematic break stand before the title', () => {
        expect(
            findingsOf(
                book({ [VISION]: '---\n\n# عنوان\n\nمتن\n' }),
                BookCheckCode.SingleChapterHeading,
            ),
        ).toEqual([]);
    });

    it.each([
        ['# فصل صفر: مبانی\n'],
        [`# فصل سی${HALF_SPACE}ونهم: معماری یکپارچه\n`],
        ['# فصل ششم: پشت‌بام شهر\n'],
        ['# فصل ۶ - پشت‌بام شهر\n'],
        ['# فصل ششم\n'],
    ])('reports a hand-written chapter label in %j', (text) => {
        expect(
            findingsOf(
                book({ [VISION]: text }),
                BookCheckCode.ManualChapterLabel,
            ),
        ).toEqual([
            {
                file: VISION,
                line: 1,
                message:
                    'starts with a chapter label; labels like «فصل ششم» are added automatically, so write only the title',
                severity: Severity.Error,
            },
        ]);
    });

    it('allows a title that merely mentions a chapter', () => {
        expect(
            findingsOf(
                book({
                    [VISION]:
                        '# فصلی تازه در آموزش\n\n## یادآوری کوتاه فصل ششم\n',
                }),
                BookCheckCode.ManualChapterLabel,
            ),
        ).toEqual([]);
    });

    it('lists mentions of chapters and parts with what they point to now', () => {
        const { manifest } = parseManifest(
            `title: کتاب
contents:
    - part: خاک‌شناسی
      chapters:
          - part-1/face.md
          - planned: آفت‌های برگ
`,
            'content/book/book.yml',
        );
        if (manifest === null) throw new Error('invalid manifest fixture');
        const subject: BookUnderCheck = {
            chapters: [
                {
                    file: 'content/book/part-1/face.md',
                    text: '# سیمای باغچه\n\nفصل دوم و بخش نخست را ببینید؛ فصل هفتم نشان می‌دهد.\n',
                },
            ],
            contentFiles: ['content/book/part-1/face.md'],
            manifest,
            manifestFile: 'content/book/book.yml',
        };

        expect(
            BOOK_CHECKS.run(subject)
                .filter(
                    (finding) =>
                        finding.code === BookCheckCode.ChapterReference,
                )
                .map(({ line, message, severity }) => [
                    line,
                    severity,
                    message,
                ]),
        ).toEqual([
            [
                3,
                Severity.Warning,
                'mentions «فصل دوم», which is now «فصل دوم: آفت‌های برگ»',
            ],
            [
                3,
                Severity.Warning,
                'mentions «بخش نخست», which is now «بخش نخست: خاک‌شناسی»',
            ],
            [
                3,
                Severity.Warning,
                'mentions «فصل هفتم», but the book has no chapter 7',
            ],
        ]);
    });

    it('leaves a part label that opens a heading alone, but reports parts and chapters a heading names', () => {
        const { manifest } = parseManifest(
            `title: کتاب
contents:
    - part: خاک‌شناسی
      chapters:
          - part-1/face.md
`,
            'content/book/book.yml',
        );
        if (manifest === null) throw new Error('invalid manifest fixture');
        const subject: BookUnderCheck = {
            chapters: [
                {
                    file: 'content/book/part-1/face.md',
                    text: '# سیمای باغچه\n\n## بخش نخست: معماری\n\n### ۵. بخش پنجم: استانداردها\n\n### آبیاری شبانه: بخش هشتم\n\n## گذار به بخش نخست کتاب\n\n### یادآوری کوتاه فصل هشتم\n',
                },
            ],
            contentFiles: ['content/book/part-1/face.md'],
            manifest,
            manifestFile: 'content/book/book.yml',
        };

        expect(
            BOOK_CHECKS.run(subject)
                .filter(
                    (finding) =>
                        finding.code === BookCheckCode.ChapterReference,
                )
                .map(({ line, message }) => [line, message]),
        ).toEqual([
            [9, 'mentions «بخش نخست», which is now «بخش نخست: خاک‌شناسی»'],
            [11, 'mentions «فصل هشتم», but the book has no chapter 8'],
        ]);
    });

    it('reports every line with Arabic letters', () => {
        expect(
            findingsOf(
                book({ [VISION]: '# عنوان\n\nکتاب علمي\n\nسالم\n\nكار\n' }),
                BookCheckCode.ArabicLetters,
            ),
        ).toEqual([
            {
                file: VISION,
                line: 3,
                message: 'uses Arabic ي or ك; write Persian ی and ک',
                severity: Severity.Warning,
            },
            {
                file: VISION,
                line: 7,
                message: 'uses Arabic ي or ك; write Persian ی and ک',
                severity: Severity.Warning,
            },
        ]);
    });

    it('reports pasted passages and leftover notes, pointing at the first one', () => {
        const text =
            '# عنوان\n\nمتن.\n\n—----------\n\nاین بخش را بازنویسی کن\n\nاین نسخه، نسخه بهتری است.\n';

        expect(
            findingsOf(book({ [VISION]: text }), BookCheckCode.LeftoverText),
        ).toEqual([
            {
                file: VISION,
                line: 7,
                message:
                    'still contains 1 pasted passage and 1 leftover note; remove them',
                severity: Severity.Warning,
            },
        ]);
    });

    it('reports images, empty links and anchors that lead nowhere, but not addresses or code', () => {
        const text = [
            '# عنوان',
            '![باغ](garden.png)',
            '[خالی]() و [گم](#nowhere)',
            '[درست](#خاک-برگ) و [پیوند](https://example.org) و `[کد]()`',
            '## خاک برگ',
        ].join('\n\n');

        expect(
            findingsOf(book({ [VISION]: text }), BookCheckCode.LostLink).map(
                ({ line, severity }) => [line, severity],
            ),
        ).toEqual([
            [3, Severity.Warning],
            [5, Severity.Warning],
            [5, Severity.Warning],
        ]);
    });

    it('reports raw HTML outside code fences', () => {
        const text =
            '# عنوان\n\nمتن <span style="color:red">قرمز</span>\n\n```\n<div>نمونه کد</div>\n```\n';

        expect(
            findingsOf(book({ [VISION]: text }), BookCheckCode.RawHtml),
        ).toEqual([
            {
                file: VISION,
                line: 3,
                message: 'contains HTML; use Markdown instead',
                severity: Severity.Warning,
            },
        ]);
    });

    it('reports emoji but not arrows or check marks', () => {
        expect(
            findingsOf(
                book({ [VISION]: '# عنوان\n\nعالی 😀\n\n↔ ✓ ●\n\nخوب 👍🏽\n' }),
                BookCheckCode.Emoji,
            ),
        ).toEqual([
            {
                file: VISION,
                line: 3,
                message: 'contains an emoji; the book uses words instead',
                severity: Severity.Warning,
            },
            {
                file: VISION,
                line: 7,
                message: 'contains an emoji; the book uses words instead',
                severity: Severity.Warning,
            },
        ]);
    });
});
