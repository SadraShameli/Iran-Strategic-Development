import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { Severity } from '~/lib/book/checks/Check';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import { fillTranslations } from '~/lib/book/editing/manifestEdits';
import { sha256Of } from '~/server/book/atomicFiles';
import { manuscriptShaOf } from '~/server/book/Manuscript';

import {
    GARDEN_MANIFEST,
    manuscriptOf,
    UPDATED_AT,
} from './manuscriptFixtures';

const BYTE_ORDER_MARK = '\u{FEFF}';
const CHAPTERS = {
    'part-2/drafts/idea.md': '# ایده\n',
    'part-2/one.md': '# یکم\n',
};
const root = await mkdtemp(path.join(tmpdir(), 'manuscript-'));

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

function readable() {
    const manuscript = manuscriptOf(GARDEN_MANIFEST, CHAPTERS);
    const { manifest } = manuscript.readManifest();
    if (manifest === null) throw new Error('expected a manifest');
    return { manifest, manuscript };
}

describe('Manuscript.readManifest', () => {
    it('reads book.yml with the sha256 of its text', () => {
        const { issues, manifest, manifestSha } =
            manuscriptOf(GARDEN_MANIFEST).readManifest();

        expect(issues).toEqual([]);
        expect(manifest?.title).toBe('باغ');
        expect(manifestSha).toBe(sha256Of(GARDEN_MANIFEST));
    });

    it('reports a missing book.yml', () => {
        expect(manuscriptOf(null, CHAPTERS).readManifest()).toEqual({
            issues: [
                {
                    detail: {
                        values: {},
                        variant: ManifestIssueCode.Missing,
                    },
                    file: 'content/book/book.yml',
                    message:
                        'The book manifest is missing; create content/book/book.yml',
                    severity: Severity.Error,
                },
            ],
            manifest: null,
            manifestSha: null,
        });
    });

    it('names the file and the sha256 of a book.yml it cannot parse', () => {
        const { issues, manifest, manifestSha } =
            manuscriptOf('title: [\n').readManifest();

        expect(manifest).toBeNull();
        expect(manifestSha).toBe(sha256Of('title: [\n'));
        expect(issues[0]).toMatchObject({
            file: 'content/book/book.yml',
            severity: Severity.Error,
        });
    });
});

describe('Manuscript chapters', () => {
    it('gives the texts and times of the listed chapters and leaves out missing files', () => {
        const { manifest, manuscript } = readable();

        expect([...manuscript.chapterSources(manifest)]).toEqual([
            ['part-2/one.md', '# یکم\n'],
        ]);
        expect([...manuscript.modifiedTimes(manifest)]).toEqual([
            ['part-2/one.md', UPDATED_AT.toISOString()],
        ]);
    });

    it('lists every chapter file of the book, also the ones book.yml does not name', () => {
        expect(readable().manuscript.chapterFiles).toEqual([
            'content/book/part-2/drafts/idea.md',
            'content/book/part-2/one.md',
        ]);
    });

    it('prepares the book for the checks', () => {
        const { issues, manifestSha, subject } =
            readable().manuscript.underCheck();

        expect(issues).toEqual([]);
        expect(manifestSha).toBe(sha256Of(GARDEN_MANIFEST));
        expect(subject?.chapters).toEqual([
            { file: 'content/book/part-2/one.md', text: '# یکم\n' },
            { file: 'content/book/part-2/missing.md', text: null },
        ]);
        expect(subject?.manifestFile).toBe('content/book/book.yml');
    });

    it('has nothing to check without a readable book.yml', () => {
        const { issues, manifestSha, subject } =
            manuscriptOf('title: [\n').underCheck();

        expect(subject).toBeNull();
        expect(issues).not.toEqual([]);
        expect(manifestSha).toBe(sha256Of('title: [\n'));
    });

    it('knows whether it holds anything', () => {
        expect(manuscriptOf(null).isEmpty).toBe(true);
        expect(readable().manuscript.isEmpty).toBe(false);
    });
});

describe('Manuscript.sha256', () => {
    it('depends on every path and text, not on the order of the files', () => {
        const sha = manuscriptOf(null, { 'a.md': 'یک', 'b.md': 'دو' }).sha256;

        expect(manuscriptOf(null, { 'a.md': 'یک', 'b.md': 'دو' }).sha256).toBe(
            sha,
        );
        expect(
            manuscriptOf(null, { 'a.md': 'دو', 'b.md': 'یک' }).sha256,
        ).not.toBe(sha);
        expect(
            manuscriptOf(null, { 'a.md': 'یک', 'c.md': 'دو' }).sha256,
        ).not.toBe(sha);
    });

    it('can be told from the shas alone, without reading the texts', () => {
        const shas = new Map([
            ['content/book/a.md', sha256Of('یک')],
            ['content/book/b.md', sha256Of('دو')],
        ]);

        expect(manuscriptShaOf(shas)).toBe(
            manuscriptOf(null, { 'a.md': 'یک', 'b.md': 'دو' }).sha256,
        );
    });
});

describe('Manuscript.writeTo', () => {
    it('writes the whole book under a folder, exactly as it is stored', async () => {
        const text = `${BYTE_ORDER_MARK}# یکم\r\n\r\nبدون خط پایانی`;

        await manuscriptOf(GARDEN_MANIFEST, { 'part-2/one.md': text }).writeTo(
            root,
        );

        const written = await readdir(path.join(root, 'content', 'book'), {
            recursive: true,
        });
        expect(new Set(written)).toEqual(
            new Set(['book.yml', 'part-2', path.join('part-2', 'one.md')]),
        );
        await expect(
            readFile(
                path.join(root, 'content', 'book', 'part-2', 'one.md'),
                'utf8',
            ),
        ).resolves.toBe(text);
    });
});

describe('what the typesetter reads', () => {
    it('is the same with and without translated titles', async () => {
        const names = { en: 'English', nl: 'Nederlands' };
        const known = ['باغ', 'یکم'].map((title) => [title, names] as const);
        const translated = fillTranslations(
            GARDEN_MANIFEST,
            new Map([['part-2/one.md', 'یکم']]),
            new Map(known),
        );
        if (!translated.ok) throw new Error(translated.error);
        const inputs = await Promise.all(
            [GARDEN_MANIFEST, translated.text].map(async (manifest, index) => {
                const folder = path.join(root, `typst-${String(index)}`);
                await manuscriptOf(manifest, CHAPTERS).writeTo(folder);
                return readFile(
                    path.join(folder, 'content', 'book', 'book.yml'),
                    'utf8',
                );
            }),
        );

        expect(translated.text).toContain('nl: Nederlands');
        expect(inputs[1]).toBe(inputs[0]);
        expect(inputs[0]).toBe(GARDEN_MANIFEST);
    });
});
