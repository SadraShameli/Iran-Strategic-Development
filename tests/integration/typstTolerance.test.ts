import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { REPOSITORY } from '~tests/stubs/sampleBook';

import { anchorsOf } from '~/lib/book/links';
import { parseMarkdownBlocks } from '~/lib/book/markdown';
import { TypstTool } from '~/server/book/TypstTool';

const HEADINGS = `# خاک

## ۱. خاک برگ و آب‌یاری (نمونه)، Test_One

## ۱. خاک برگ و آب‌یاری (نمونه)، Test_One

## **درشت** و \`کد\` و [پیوند](https://example.org)!

## می‌شود ۱۲۳ — a-b «نقل»
`;
const typst = new TypstTool();
const root = await mkdtemp(path.join(tmpdir(), 'typst-tolerance-'));
const project = {
    fontPaths: [path.join(REPOSITORY, 'fonts')],
    input: path.join(root, 'typst', 'book.typ'),
    output: path.join(root, 'book.pdf'),
    root,
};

const LONG_TITLE =
    'باغ خاک آب نور سایه گلدان بذر ریشه برگ شاخه میوه باران آفتاب';
const PAGE_MARGIN = 56.7;
const FOOTER = 62;
const positionSchema = z.tuple([z.number(), z.number()]);

async function contentsNumbers(file: string): Promise<number[]> {
    const document = await getDocument({
        data: new Uint8Array(await readFile(file)),
    }).promise;
    const page = await document.getPage(2);
    const { items } = await page.getTextContent();
    return items
        .filter((item) => 'str' in item)
        .filter(({ str }) => /^[۰-۹]+$/u.test(str))
        .map(({ transform }) => positionSchema.parse(transform.slice(4)))
        .filter(([, baseline]) => baseline > FOOTER)
        .map(([left]) => left);
}

async function writeChapter(text: string): Promise<void> {
    await writeFile(path.join(root, 'content', 'book', 'soil.md'), text);
}

describe.skipIf((await typst.find()) === null)(
    'typst/book.typ (needs Typst)',
    () => {
        beforeAll(async () => {
            await mkdir(path.join(root, 'content', 'book'), {
                recursive: true,
            });
            await Promise.all([
                cp(path.join(REPOSITORY, 'typst'), path.join(root, 'typst'), {
                    recursive: true,
                }),
                writeFile(
                    path.join(root, 'content', 'book', 'book.yml'),
                    'title: باغ\ncontents:\n    - soil.md\n',
                ),
            ]);
        });

        afterAll(async () => {
            await rm(root, { force: true, recursive: true });
        });

        it.each([
            '![گلدان](a.png)',
            '![](a.png)',
            '[خالی]()',
            '[گم](#nothing)',
            '[خاک](#خاک)',
            '<img src="a.png">',
            '<a href="#nothing">گم</a>',
            '<table><tr><td rowspan="1000000">خانه</td></tr></table>',
            '<svg><rect/></svg> یک<br>دو <b>سه</b>',
        ])('typesets the book with %s in a chapter', async (text) => {
            await writeChapter(`# خاک\n\nپیش ${text} پس\n`);

            const { exitCode, stderr } = await typst.compile(project);

            expect(stderr).toBe('');
            expect(exitCode).toBe(0);
        });

        it('gives headings the names the check for lost links expects', async () => {
            await writeChapter(HEADINGS);

            const labels = await typst.eval(
                'query(heading).filter(h => h.has("label")).map(h => str(h.label))',
                project,
            );

            expect(labels).toEqual(
                [...anchorsOf(parseMarkdownBlocks(HEADINGS))].map(
                    (anchor) => `c1-${anchor}`,
                ),
            );
        });

        it('never skips a heading level, also after a second # in a chapter', async () => {
            await writeChapter(
                '# خاک\n\n## ۱. برگ\n\n### ۱ـ۱. ریشه\n\n# باد\n',
            );

            const headings = await typst.eval(
                'query(heading).slice(1).map(h => (h.level, h.outlined))',
                project,
            );

            expect(headings).toEqual([
                [1, true],
                [2, false],
                [3, false],
                [2, false],
            ]);
        });

        it('keeps every page number of the contents at the edge, however long the title', async () => {
            const manifest = path.join(root, 'content', 'book', 'book.yml');
            const before = await readFile(manifest, 'utf8');
            const titles = Array.from(
                { length: 14 },
                (_, index) =>
                    `    - planned: ${LONG_TITLE}${'ا'.repeat(index)}`,
            );
            await writeFile(
                manifest,
                `title: باغ\ncontents:\n${titles.join('\n')}\n`,
            );

            await typst.compile(project);
            const numbers = await contentsNumbers(project.output);
            await writeFile(manifest, before);

            expect(numbers).toHaveLength(titles.length);
            for (const left of numbers)
                expect(left).toBeCloseTo(PAGE_MARGIN, 0);
        });
    },
);
