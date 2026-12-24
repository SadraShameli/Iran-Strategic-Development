import { describe, expect, it } from 'vitest';

import {
    BookCheckCode,
    BookFindingVariant,
    MANIFEST_CODE,
} from '~/lib/book/checks/bookCheckCodes';
import { BOOK_CHECKS } from '~/lib/book/checks/bookChecks';
import { parseManifest } from '~/lib/book/manifest';
import { isolated } from '~/lib/i18n/bidi';
import { findingName, findingText } from '~/lib/i18n/findingText';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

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

    it('says in English exactly what the command line prints', () => {
        const findings = everyFinding();

        expect(
            findings.map((finding) => findingText(finding, english)),
        ).toEqual(findings.map(({ message }) => message));
    });

    it('never falls back to the raw message in Persian', () => {
        for (const finding of everyFinding()) {
            const text = findingText(finding, persian);
            expect(text).not.toContain(finding.message);
            expect(text).toMatch(/^\p{Script=Arabic}/u);
        }
    });

    it('fills in references, files and counts in Persian', () => {
        expect(persianTextOf(BookFindingVariant.ReferenceToNoChapter)).toEqual([
            'به «فصل ۱۴۰۰» اشاره می‌کند، اما کتاب فصل ۱۴۰۰ ندارد',
        ]);
        expect(persianTextOf(BookFindingVariant.ReferenceToNoPart)).toEqual([
            'به «بخش نهم» اشاره می‌کند، اما کتاب بخش ۹ ندارد',
        ]);
        expect(persianTextOf(BookFindingVariant.ReferenceNow)).toEqual([
            'به «فصل دوم» اشاره می‌کند که اکنون «فصل دوم: عنوان» است',
        ]);
        expect(persianTextOf(BookFindingVariant.LeftoverNotes)[0]).toContain(
            '۲ یادداشت جامانده',
        );
        expect(persianTextOf(BookFindingVariant.FileMissing)[0]).toContain(
            isolated('content/book/gone.md'),
        );
    });

    it('shows the raw message of a finding without the data it needs', () => {
        const finding = {
            code: BookCheckCode.ChapterReference,
            message: 'mentions «فصل نهم»',
        };

        expect(findingText(finding, english)).toBe(
            'The check “chapter-reference” reports: mentions «فصل نهم»',
        );
        expect(findingText(finding, persian)).toContain(finding.message);
        expect(
            findingText(
                { ...finding, detail: { values: {}, variant: 'newer' } },
                english,
            ),
        ).toContain('reports: mentions');
    });

    it('keeps the message of a broken book.yml', () => {
        const finding = { code: MANIFEST_CODE, message: 'title: Required' };

        expect(findingText(finding, english)).toBe('title: Required');
        expect(findingText(finding, persian)).toContain('title: Required');
    });
});

describe('findingName', () => {
    it('names a check, and shows an unknown one by its code', () => {
        expect(findingName(BookCheckCode.Emoji, english)).toBe('Emoji');
        expect(findingName(BookCheckCode.Emoji, persian)).toBe('شکلک');
        expect(findingName('newer', persian)).toBe('newer');
    });
});
