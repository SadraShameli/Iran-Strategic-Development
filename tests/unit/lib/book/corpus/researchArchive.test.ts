import { describe, expect, it } from 'vitest';

import { classifyFileName } from '~/lib/book/corpus/classifyFileName';
import {
    FileChange,
    findIdClashes,
    planChanges,
    renderResearchFile,
    RESEARCH_FOLDERS,
    researchFilePath,
} from '~/lib/book/corpus/researchArchive';

const SHA = 'ab'.repeat(32);

describe('renderResearchFile', () => {
    it('puts the title, source, hash, kind and id in front of the cleaned text', () => {
        const file = renderResearchFile({
            body: '# فصل ششم: پشت‌بام\n\nمتن.\n',
            classification: classifyFileName(
                ' بخش دوم  مقصد باغبان؛ پشت‌بام.docx',
            ),
            sha256: SHA,
        });

        expect(file.text).toBe(
            [
                '---',
                'title: بخش دوم مقصد باغبان؛ پشت‌بام',
                'source: " بخش دوم  مقصد باغبان؛ پشت‌بام.docx"',
                `sha256: ${SHA}`,
                'kind: manuscript',
                'id: manuscripts/part-2',
                '---',
                '',
                '# فصل ششم: پشت‌بام',
                '',
                'متن.',
                '',
            ].join('\n'),
        );
        expect(file.bodyStartLine).toBe(9);
    });

    it('stores every document under its id, manuscripts included, never in the book', () => {
        expect(researchFilePath('manuscripts/part-2')).toBe(
            'manuscripts/part-2.md',
        );
        expect(RESEARCH_FOLDERS).toContain('manuscripts');
        expect(RESEARCH_FOLDERS).not.toContain('book');
    });
});

describe('planChanges', () => {
    it('creates new files, updates changed ones, deletes stale ones and counts the rest', () => {
        const plan = planChanges(
            new Map([
                ['clusters/c01.md', 'same'],
                ['clusters/c02.md', 'new text'],
                ['INDEX.md', 'index v2'],
                ['rc/p16-rc01.md', 'brand new'],
            ]),
            new Map([
                ['clusters/c01.md', 'same'],
                ['clusters/c02.md', 'old text'],
                ['clusters/c99.md', 'stale'],
                ['INDEX.md', 'index v1'],
            ]),
        );

        expect(plan).toEqual({
            changes: [
                { change: FileChange.Update, path: 'INDEX.md' },
                { change: FileChange.Update, path: 'clusters/c02.md' },
                { change: FileChange.Delete, path: 'clusters/c99.md' },
                { change: FileChange.Create, path: 'rc/p16-rc01.md' },
            ],
            unchanged: 1,
        });
    });
});

describe('findIdClashes', () => {
    it('reports files whose names map to the same research file', () => {
        expect(
            findIdClashes(
                ['خوشه ۱.docx', ' خوشه ۱.docx', 'خوشه ۲.docx'].map((name) =>
                    classifyFileName(name),
                ),
            ),
        ).toEqual([
            {
                fileNames: ['خوشه ۱.docx', ' خوشه ۱.docx'],
                id: 'clusters/c01',
            },
        ]);
    });
});
