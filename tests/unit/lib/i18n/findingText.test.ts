import { describe, expect, it } from 'vitest';
import { shownIn } from '~tests/stubs/shownIn';
import {
    sampleSnapshot,
    translatedSnapshot,
} from '~tests/unit/components/fixtures';

import {
    BookCheckCode,
    BookFindingVariant,
    MANIFEST_CODE,
} from '~/lib/book/checks/bookCheckCodes';
import { BOOK_CHECKS } from '~/lib/book/checks/bookChecks';
import { parseManifest } from '~/lib/book/manifest';
import type { SnapshotChapter } from '~/lib/book/snapshot';
import { isolated } from '~/lib/i18n/bidi';
import { findingName, findingText } from '~/lib/i18n/findingText';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const dutch = textIn(Locale.Dutch, 'checks');
const english = textIn(Locale.English, 'checks');
const persian = textIn(Locale.Persian, 'checks');

const PROMPT = '-----------\n\nاین بخش را بازنویسی کن';
const NOTE = 'این نسخه، نسخه بهتری است.';

const CHAPTERS: readonly (readonly [string, null | string])[] = [
    ['one.md', '# فصل ششم\n\nکتاب علمي 😀 <b>متن</b>\n'],
    ['two.md', `متن\n\n# عنوان\n\n# عنوان دیگر\n\n${PROMPT}\n`],
    ['three.md', `# عنوان\n\n${NOTE}\n\nاین نسخه، نسخه دیگری است.\n`],
    ['four.md', `# عنوان\n\n${PROMPT}\n\n${NOTE}\n`],
    ['five.md', '# عنوان\n\nفصل دوم، فصل ۱۴۰۰ و بخش نهم را ببینید.\n'],
    ['six.md', '# عنوان\n\n![باغ](garden.png)\n\n[خالی]()\n\n[گم](#nowhere)\n'],
    ['gone.md', null],
];

function everyFinding() {
    const { manifest } = parseManifest(
        `title: کتاب\ncontents:\n${CHAPTERS.map(([file]) => `    - ${file}\n`).join('')}`,
        'content/book/book.yml',
    );
    if (manifest === null) throw new Error('invalid manifest fixture');
    return BOOK_CHECKS.run({
        chapters: CHAPTERS.map(([file, text]) => ({
            file: `content/book/${file}`,
            text,
        })),
        contentFiles: ['content/book/draft.md'],
        manifest,
        manifestFile: 'content/book/book.yml',
    });
}

function persianTextOf(variant: BookFindingVariant): string[] {
    return everyFinding()
        .filter(({ detail }) => detail?.variant === variant)
        .map((finding) => findingText(finding, persian));
}

describe('findingText', () => {
    it('covers every check and every variant with this manuscript', () => {
        const findings = everyFinding();

        expect(new Set(findings.map(({ code }) => code))).toEqual(
            new Set(Object.values(BookCheckCode)),
        );
        expect(
            new Set(findings.flatMap(({ detail }) => detail?.variant ?? [])),
        ).toEqual(new Set(Object.values(BookFindingVariant)));
    });

    it('says in every language what the page shows, never the raw message', () => {
        for (const finding of everyFinding()) {
            expect(findingText(finding, persian)).toMatch(
                /^\p{Script=Arabic}/u,
            );
            for (const text of [dutch, english, persian]) {
                expect(findingText(finding, text)).not.toContain('reports:');
                expect(findingText(finding, text)).not.toMatch(
                    /book\.yml|HTML|Markdown/u,
                );
            }
        }
    });

    it('fills in references, files and counts in Persian', () => {
        expect(persianTextOf(BookFindingVariant.ReferenceToNoChapter)).toEqual([
            `متن به «${isolated('فصل ۱۴۰۰')}» اشاره می‌کند، اما کتاب فصل ۱۴۰۰ ندارد. شماره را درست کنید.`,
        ]);
        expect(persianTextOf(BookFindingVariant.ReferenceToNoPart)).toEqual([
            `متن به «${isolated('بخش نهم')}» اشاره می‌کند، اما کتاب بخش ۹ ندارد. شماره را درست کنید.`,
        ]);
        expect(persianTextOf(BookFindingVariant.ReferenceNow)).toEqual([
            `متن به «${isolated('فصل دوم')}» اشاره می‌کند که اکنون «${isolated('فصل دوم: عنوان')}» است. اگر منظور فصل یا بخش دیگری است، شماره را درست کنید؛ وگرنه نیازی به تغییر نیست.`,
        ]);
        expect(persianTextOf(BookFindingVariant.LeftoverNotes)[0]).toContain(
            '۲ یادداشت جامانده',
        );
        expect(persianTextOf(BookFindingVariant.FileMissing)[0]).toContain(
            isolated('gone.md'),
        );
    });

    it('names in the language of the page what a reference means now, and quotes the text', () => {
        const finding = everyFinding().find(
            ({ detail }) => detail?.variant === BookFindingVariant.ReferenceNow,
        );
        if (finding === undefined) throw new Error('no reference');
        const numbered = {
            chapters: [
                {
                    ...translatedSnapshot().chapters[0],
                    number: 2,
                    title: 'دوم',
                    titles: { en: 'The second' },
                } as SnapshotChapter,
            ],
        };
        const book = shownIn(Locale.English, sampleSnapshot(numbered));

        expect(findingText(finding, english, book)).toContain(
            `mentions “${isolated('فصل دوم')}”, which is now “${isolated('Chapter 2: The second')}”`,
        );
        expect(findingText(finding, english)).toContain(
            isolated('فصل دوم: عنوان'),
        );
    });

    it('shows the raw message of a finding without the data it needs', () => {
        const finding = {
            code: BookCheckCode.ChapterReference,
            message: 'mentions «فصل نهم»',
        };

        expect(findingText(finding, english)).toBe(
            `The check “${isolated('chapter-reference')}” reports: ${isolated('mentions «فصل نهم»')}`,
        );
        expect(findingText(finding, persian)).toContain(finding.message);
        expect(
            findingText(
                { ...finding, detail: { values: {}, variant: 'newer' } },
                english,
            ),
        ).toContain('reports: ');
    });

    it('leaves the message of the program out of a mistake in the order of the book', () => {
        const finding = { code: MANIFEST_CODE, message: 'title: Required' };

        for (const text of [dutch, english, persian]) {
            expect(findingText(finding, text)).not.toContain('Required');
        }
    });

    it('writes full sentences: a capital, and a point at the end', () => {
        for (const finding of everyFinding()) {
            for (const text of [dutch, english]) {
                expect(findingText(finding, text)).toMatch(/^\p{Lu}.*\.$/su);
            }
            expect(findingText(finding, persian)).toMatch(/\.$/u);
        }
    });

    it('speaks of one leftover note as one', () => {
        const textOf = (notes: number, t: typeof english) =>
            findingText(
                {
                    code: BookCheckCode.LeftoverText,
                    detail: {
                        values: { notes },
                        variant: BookFindingVariant.LeftoverNotes,
                    },
                    message: 'raw',
                },
                t,
            );

        expect(textOf(1, english)).toContain('Delete it.');
        expect(textOf(3, english)).toContain('Delete them.');
        expect(textOf(1, dutch)).toContain('Verwijder die.');
        expect(textOf(3, dutch)).toContain('Verwijder ze.');
        expect(textOf(1, persian)).toContain('آن را پاک کنید');
        expect(textOf(3, persian)).toContain('آن‌ها را پاک کنید');
    });
});

describe('findingName', () => {
    it('names a check, and shows an unknown one by its code', () => {
        expect(findingName(BookCheckCode.Emoji, english)).toBe('Emoji');
        expect(findingName(BookCheckCode.Emoji, persian)).toBe('شکلک');
        expect(findingName('newer', persian)).toBe('newer');
    });
});
