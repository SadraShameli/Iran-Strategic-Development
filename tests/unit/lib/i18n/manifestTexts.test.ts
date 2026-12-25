import { describe, expect, it } from 'vitest';

import { MANIFEST_CODE } from '~/lib/book/checks/bookCheckCodes';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import {
    type EditRefusal,
    EditRefusalCode,
    entryGone,
    manifestInvalid,
    topLevelOnly,
} from '~/lib/book/editing/editRefusals';
import { parseManifest } from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';
import { findingText, refusalText } from '~/lib/i18n/findingText';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const dutch = textIn(Locale.Dutch, 'checks');
const english = textIn(Locale.English, 'checks');
const persian = textIn(Locale.Persian, 'checks');
const FILE = 'content/book/book.yml';
const ISOLATES = /[⁦⁨⁩]/gu;

function contents(entries: string): string {
    return `title: باغ\ncontents:\n${entries}`;
}

function shown(text: string): string {
    return text.replaceAll(ISOLATES, '');
}

describe('mistakes in book.yml', () => {
    it.each([
        ['', ManifestIssueCode.WithoutFields],
        ['title: باغ', ManifestIssueCode.FieldMissing],
        ['title: ""\ncontents: [a.md]', ManifestIssueCode.FieldEmpty],
        ['title: 5\ncontents: [a.md]', ManifestIssueCode.FieldWrong],
        ['title: باغ\ncontents: []', ManifestIssueCode.ContentsEmpty],
        ['title: باغ\ncontents: [a.md]\nx: 1', ManifestIssueCode.FieldUnknown],
        [contents('    - a.txt'), ManifestIssueCode.ChapterFile],
        [contents('    - 5'), ManifestIssueCode.EntryForm],
        [
            contents('    - part: خاک\n      chapters: [{x: 1}]'),
            ManifestIssueCode.ChapterForm,
        ],
        [contents('    - note: آب'), ManifestIssueCode.NoteChoice],
        [
            contents('    - note: آب\n      file: a.txt'),
            ManifestIssueCode.NoteFile,
        ],
        [contents('    - planned: 5'), ManifestIssueCode.PlannedTitle],
        [contents('    - a.md\n    - a.md'), ManifestIssueCode.FileRepeated],
        ['title: "باغ', ManifestIssueCode.Syntax],
    ])('%j is told apart as %s', (text, variant) => {
        const { issues, manifest } = parseManifest(text, FILE);

        expect(manifest).toBeNull();
        expect(issues.map(({ detail }) => detail?.variant)).toContain(variant);
    });

    it('is told in Persian without the message of the program, which stays in the finding', () => {
        const [issue] = parseManifest('title: باغ', FILE).issues;
        if (issue === undefined) throw new Error('no issue');
        const finding = { ...issue, code: MANIFEST_CODE };

        expect(shown(findingText(finding, persian))).toBe(
            'سطر contents: نوشته نشده است. آن را بیفزایید.',
        );
        expect(findingText(finding, english)).toBe(
            'The line contents: is missing. Add it.',
        );
        expect(issue.message).toContain('expected array');
    });

    it('has a text for every code in every language', () => {
        const values = { field: 'title', file: 'a.md', message: 'm' };
        for (const variant of Object.values(ManifestIssueCode)) {
            const finding = {
                code: MANIFEST_CODE,
                detail: { values, variant },
                message: 'raw',
            };
            expect(findingText(finding, dutch)).not.toContain('raw');
            expect(findingText(finding, english)).not.toContain('raw');
            expect(shown(findingText(finding, persian))).toMatch(
                /\p{Script=Arabic}/u,
            );
        }
    });
});

describe('refusalText', () => {
    it('names the kind and the number of an entry in the language of the reader', () => {
        const gone = entryGone({ kind: EntryKind.Chapter, number: 45 });

        expect(gone.error).toBe('There is no chapter 45.');
        expect(refusalText(gone, persian)).toBe(
            'کتاب دیگر فصل ۴۵ ندارد. صفحه را تازه کنید.',
        );
        expect(refusalText(topLevelOnly(EntryKind.Note), persian)).toMatch(
            /^یادداشت درون بخش/u,
        );
    });

    it('says on which line book.yml is wrong, when that is known', () => {
        const { issues } = parseManifest('title: باغ\ncontents: []', FILE);
        const located = manifestInvalid(issues);
        const persianText = (refusal: EditRefusal) =>
            shown(refusalText(refusal, persian));

        expect(refusalText(located, english)).toBe(
            'The order of the book has a mistake on line 2. Correct it first.',
        );
        expect(persianText(located)).toBe(
            'ترتیب کتاب در سطر ۲ اشکالی دارد. نخست آن را درست کنید.',
        );
        expect(persianText(manifestInvalid([]))).toBe(
            'ترتیب کتاب اشکالی دارد. نخست آن را درست کنید.',
        );
    });

    it('has a text for every code in every language, and passes on an unknown one', () => {
        const values = {
            file: 'a.md',
            kind: 'note',
            line: 1,
            message: 'm',
            number: 3,
        };
        for (const variant of Object.values(EditRefusalCode)) {
            const refusal = { detail: { values, variant }, error: 'raw' };
            expect(refusalText(refusal, dutch)).not.toContain('raw');
            expect(refusalText(refusal, english)).not.toContain('raw');
            expect(shown(refusalText(refusal, persian))).toMatch(
                /\p{Script=Arabic}/u,
            );
        }
        expect(refusalText({ error: 'raw' }, english)).toContain('raw');
        expect(refusalText({ error: 'raw' }, persian)).toContain('raw');
    });
});
