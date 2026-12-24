import { describe, expect, it } from 'vitest';

import type { BookUnderCheck } from '~/lib/book/checks/bookChecks';

import { Severity } from '~/lib/book/checks/Check';
import { checkDraft } from '~/lib/book/editing/draftCheck';
import { parseManifest } from '~/lib/book/manifest';

const MANIFEST = `title: کتاب
contents:
    - part-1/one.md
    - part-1/two.md
`;

function book(): BookUnderCheck {
    const { manifest } = parseManifest(MANIFEST, 'content/book/book.yml');
    if (manifest === null) throw new Error('invalid manifest fixture');
    return {
        chapters: [
            { file: 'content/book/part-1/one.md', text: '# یک\n\nمتن.\n' },
            { file: 'content/book/part-1/two.md', text: '# دو\n\nكتاب.\n' },
        ],
        contentFiles: [
            'content/book/part-1/one.md',
            'content/book/part-1/two.md',
        ],
        manifest,
        manifestFile: 'content/book/book.yml',
    };
}

describe('checkDraft', () => {
    it('checks the unsaved text instead of the saved file, and only that file', () => {
        expect(
            checkDraft(book(), {
                file: 'content/book/part-1/one.md',
                text: '# یک\n\nمتن با ي عربی.\n',
            }),
        ).toEqual([
            {
                code: 'arabic-letters',
                file: 'content/book/part-1/one.md',
                line: 3,
                message: 'uses Arabic ي or ك; write Persian ی and ک',
                severity: Severity.Warning,
            },
        ]);
    });

    it('checks a file that book.yml does not list yet', () => {
        expect(
            checkDraft(book(), {
                file: 'content/book/part-1/draft.md',
                text: 'بدون عنوان\n',
            }).map((problem) => problem.code),
        ).toEqual(['orphan-chapter-file', 'single-chapter-heading']);
    });

    it('reports a book.yml that does not parse, with its line', () => {
        expect(
            checkDraft(book(), {
                file: 'content/book/book.yml',
                text: 'title: کتاب\ncontents: [\n',
            }),
        ).toMatchObject([
            {
                code: 'manifest',
                file: 'content/book/book.yml',
                severity: Severity.Error,
            },
        ]);
    });
});
