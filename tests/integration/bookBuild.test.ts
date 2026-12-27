import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    type BookProject,
    buildSuccessfully,
    canBuildBooks,
    PROJECT_TIMEOUT_MS,
    startProject,
} from '~tests/stubs/bookProject';
import { REPOSITORY, STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { BookCheckCode } from '~/lib/book/checks/bookCheckCodes';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { partLabel, persianOrdinal } from '~/lib/book/labels';
import { RevisionKind } from '~/lib/book/revisionKind';
import { BuildState } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';
import { ExportStatus } from '~/server/book/Exporter';
import { PdfReader } from '~/server/book/PdfReader';
import { TypstTool } from '~/server/book/TypstTool';

describe.skipIf(!(await canBuildBooks()))('building the sample book', () => {
    let project: BookProject;

    beforeAll(async () => {
        project = await startProject();
    }, PROJECT_TIMEOUT_MS);

    afterAll(async () => {
        await project.stop();
    }, PROJECT_TIMEOUT_MS);

    const saveManifest = async (change: (text: string) => string) => {
        const current = await project.content.read(MANIFEST_FILE);
        if (current === null) throw new Error('the manifest is missing');
        await project.content.write(
            MANIFEST_FILE,
            change(current.text),
            current.sha256,
            { author: 'Reader', kind: RevisionKind.Saved },
        );
    };

    it('builds the PDF and a valid snapshot with chapters labelled by position', async () => {
        const snapshot = await buildSuccessfully(project);
        const version = snapshot.version ?? '';
        const pdf = await readFile(project.snapshots.pdfPath(version) ?? '');

        expect(snapshot.build.diagnostics).toEqual([]);
        expect(bookSnapshotSchema.parse(snapshot)).toEqual(snapshot);
        expect(version).toBe(createHash('sha256').update(pdf).digest('hex'));
        expect(
            snapshot.chapters.map(({ label, planned, title }) => [
                label,
                title,
                planned,
            ]),
        ).toEqual([
            ['فصل صفر', 'چرا در شهر باغ بسازیم؟', false],
            ['فصل نخست', 'خاک زنده در گلدان', false],
            ['فصل دوم', 'آبیاری با کمترین آب', false],
            ['فصل سوم', 'نور و سایه در حیاط کوچک', true],
            ['فصل چهارم', 'کاشت در بالکن', false],
            ['فصل پنجم', 'گیاهان همراه', false],
            ['فصل ششم', 'برداشت و نگه‌داری سبزی', true],
            ['فصل هفتم', 'همسایه‌ها و باغ مشترک', true],
            ['فصل هشتم', 'تقویم سالانه باغبان', true],
        ]);
        expect(snapshot.parts.map(({ label }) => label)).toEqual([
            'بخش نخست',
            'بخش دوم',
        ]);
        expect(
            snapshot.notes.map(({ label, title }) => [label, title]),
        ).toEqual([['یادداشت اندازه‌گیری', 'چگونه اندازه گرفتیم؟']]);
        expect(snapshot.book.pageLabels[0]).toBe('۱');
        expect(snapshot.checks).toMatchObject([
            {
                code: BookCheckCode.ChapterReference,
                file: STALE_REFERENCE.file,
                line: STALE_REFERENCE.line,
            },
        ]);
        await expect(
            readdir(path.join(project.output, 'versions')),
        ).resolves.toEqual([`${version}.pdf`]);
        await expect(
            readdir(path.join(project.output, 'drafts')),
        ).resolves.toEqual([]);
    });

    it('does not typeset the same text twice', async () => {
        const first = await buildSuccessfully(project);
        const second = await buildSuccessfully(project);

        expect(second).toEqual(first);
        await expect(project.builder.hasTriedCurrentText()).resolves.toBe(true);
    });

    it('exports exactly the pages of one chapter, keeping the book page numbers', async () => {
        const snapshot = await buildSuccessfully(project);
        const chapter = snapshot.chapters[1];
        if (chapter === undefined) throw new Error('expected chapter one');

        const result = await project.exporter.export({ chapter: 1 });
        if (result.status !== ExportStatus.Ready)
            throw new Error(result.status);
        const exported = await new PdfReader().read(result.file);

        expect(result.pages).toEqual(chapter.pages);
        expect(exported.pageCount).toBe(
            chapter.pages.end - chapter.pages.start + 1,
        );
        expect(exported.pageCount).toBeGreaterThan(1);
        expect(exported.pageLabels[0]).toBe(
            snapshot.book.pageLabels[chapter.pages.start - 1],
        );
        await expect(
            project.exporter.export({ chapter: 99 }),
        ).resolves.toMatchObject({ status: ExportStatus.Unknown });
    });

    it('records a failed build with its diagnostics and keeps the last good book', async () => {
        const good = await buildSuccessfully(project);
        await saveManifest((text) =>
            text.replace('starting-out.md', 'gone.md'),
        );

        const build = await project.builder.build();
        const snapshot = await project.snapshots.read();

        await saveManifest((text) =>
            text.replace('gone.md', 'starting-out.md'),
        );
        expect(build.state).toBe(BuildState.Failed);
        expect(build.diagnostics.length).toBeGreaterThan(0);
        expect(JSON.stringify(build.diagnostics)).not.toContain(project.output);
        expect(snapshot?.version).toBe(good.version);
        expect(snapshot?.chapters).toEqual(good.chapters);
        expect(snapshot?.checks?.map(({ code }) => code)).toContain(
            BookCheckCode.ManifestFilesExist,
        );
    });

    it('gives the same PDF for the same text after a failure', async () => {
        const { version } = await buildSuccessfully(project);
        const names = await readdir(path.join(project.output, 'versions'));

        expect(names).toEqual([`${version ?? ''}.pdf`]);
    });

    it('uses the same Persian ordinals in Typst and TypeScript', async () => {
        const ordinals = await new TypstTool().eval(
            '{ import "/typst/persian.typ": persian-ordinal, part-label; (range(0, 1001).map(persian-ordinal), part-label(8)) }',
            {
                fontPaths: [],
                input: path.join(REPOSITORY, 'typst', 'persian.typ'),
                root: REPOSITORY,
            },
        );

        expect(ordinals).toEqual([
            Array.from({ length: 1001 }, (_, index) => persianOrdinal(index)),
            partLabel(8),
        ]);
    });
});
