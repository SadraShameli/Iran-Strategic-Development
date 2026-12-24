import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { BookSnapshot } from '~/lib/book/snapshot';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { Position } from '~/lib/book/editing/manifestEdits';
import { toPersianDigits } from '~/lib/book/persian';
import { EntryKind } from '~/lib/book/snapshot';
import {
    BookEditor,
    type EditOutcome,
    EditStatus,
    type EntryExpectation,
    StructureOp,
    type StructureOperation,
} from '~/server/book/BookEditor';
import { BookHistory } from '~/server/book/BookHistory';
import { ExportStatus } from '~/server/book/Exporter';
import { PdfReader } from '~/server/book/PdfReader';
import { RevisionKind } from '~/server/db/schema';

import {
    type BookProject,
    buildSuccessfully,
    canBuildBooks,
    PROJECT_TIMEOUT_MS,
    startProject,
} from '../stubs/bookProject';

const AUTHOR = 'Reader';

function titles({ chapters }: BookSnapshot): string[] {
    return chapters.map(({ number, title }) => `${String(number)} ${title}`);
}

describe.skipIf(!(await canBuildBooks()))(
    'the structure of the sample book',
    () => {
        let project: BookProject;
        let editor: BookEditor;

        beforeAll(async () => {
            project = await startProject();
            editor = new BookEditor(project.database.queries);
        }, PROJECT_TIMEOUT_MS);

        afterAll(async () => {
            await project.stop();
        }, PROJECT_TIMEOUT_MS);

        const manifestSha = async (): Promise<string> => {
            const manifest = await project.content.read(MANIFEST_FILE);
            return manifest?.sha256 ?? '';
        };

        const apply = async (
            operation: StructureOperation,
            expect: EntryExpectation = {},
        ): Promise<EditOutcome> =>
            editor.apply(
                operation,
                { expect, manifestSha: await manifestSha() },
                AUTHOR,
            );

        it('keeps the book order of chapters, parts and the note', async () => {
            const snapshot = await buildSuccessfully(project);

            expect(snapshot.book).toMatchObject({
                subtitle: 'راهنمای سبز کردن بام و بالکن',
                title: 'دفترچه باغ شهری',
                volume: 'دفتر نخست',
            });
            expect(snapshot.entries).toEqual([
                { kind: EntryKind.Chapter, number: 0 },
                { kind: EntryKind.Part, number: 1 },
                { kind: EntryKind.Note, number: 1 },
                { kind: EntryKind.Part, number: 2 },
                { kind: EntryKind.Chapter, number: 8 },
            ]);
            expect(
                snapshot.chapters.map(({ part, sections }) => [
                    part,
                    sections.length,
                ]),
            ).toEqual([
                [null, 5],
                [1, 17],
                [1, 9],
                [1, 0],
                [2, 17],
                [2, 4],
                [2, 0],
                [2, 0],
                [null, 0],
            ]);
            expect(
                [...snapshot.chapters, ...snapshot.notes].every(
                    ({ modifiedAt, planned }) =>
                        planned === (modifiedAt === undefined),
                ),
            ).toBe(true);
        });

        it('puts standalone chapters and notes at the top of the PDF bookmarks', async () => {
            const { version } = await buildSuccessfully(project);
            const { bookmarks } = await new PdfReader().read(
                project.snapshots.pdfPath(version ?? '') ?? '',
            );

            expect(
                bookmarks
                    .filter(({ level }) => level === 1)
                    .map(({ title }) => title),
            ).toEqual([
                'فصل صفر: چرا در شهر باغ بسازیم؟',
                'بخش نخست: خاک و آب',
                'یادداشت اندازه‌گیری: چگونه اندازه گرفتیم؟',
                'بخش دوم: کاشت در شهر',
                'فصل هشتم: تقویم سالانه باغبان',
            ]);
        });

        it.each([{ chapter: 0 }, { note: 1 }])(
            'exports %j on its own, keeping the book page numbers',
            async (selection) => {
                const { chapters, notes } = await buildSuccessfully(project);
                const [entry] = 'note' in selection ? notes : chapters;
                if (entry === undefined) throw new Error('expected an entry');

                const result = await project.exporter.export(selection);
                if (result.status !== ExportStatus.Ready) {
                    throw new Error(result.status);
                }
                const exported = await new PdfReader().read(result.file);

                expect(exported.pageCount).toBe(
                    entry.pages.end - entry.pages.start + 1,
                );
                expect(exported.pageLabels[0]).toBe(
                    toPersianDigits(entry.pages.start),
                );
            },
        );

        it('renumbers the chapters after a move and moves them back', async () => {
            const before = await buildSuccessfully(project);
            const file = 'content/book/part-2/companion-plants.md';
            const moved = await apply(
                {
                    entry: { kind: EntryKind.Chapter, number: 5 },
                    op: StructureOp.Move,
                    placement: {
                        position: Position.Before,
                        target: { kind: EntryKind.Chapter, number: 1 },
                    },
                },
                { file },
            );
            expect(moved.status).toBe(EditStatus.Saved);

            const after = await buildSuccessfully(project);
            expect(titles(after).slice(0, 6)).toEqual([
                '0 چرا در شهر باغ بسازیم؟',
                '1 گیاهان همراه',
                '2 خاک زنده در گلدان',
                '3 آبیاری با کمترین آب',
                '4 نور و سایه در حیاط کوچک',
                '5 کاشت در بالکن',
            ]);
            expect(after.checks?.[0]?.detail?.values.now).toBe(
                'فصل سوم: آبیاری با کمترین آب',
            );

            const [, imported] = await new BookHistory(
                project.database.queries,
            ).versions(MANIFEST_FILE);
            await new BookHistory(project.database.queries).restore({
                author: AUTHOR,
                expectedSha: await manifestSha(),
                file: MANIFEST_FILE,
                revision: imported?.revision ?? '',
            });
            const restored = await buildSuccessfully(project);
            expect(titles(restored)).toEqual(titles(before));
            expect(restored.version).toBe(before.version);
        });

        it('starts a planned chapter in a new file and writes both in one go', async () => {
            const started = await editor.startWriting(
                { kind: EntryKind.Chapter, number: 3 },
                {
                    expect: { title: 'نور و سایه در حیاط کوچک' },
                    manifestSha: await manifestSha(),
                },
                AUTHOR,
            );
            if (started.status !== EditStatus.Saved) {
                throw new Error(started.error);
            }
            const file = started.file ?? '';

            expect(file).toMatch(/^content\/book\/.+\.md$/u);
            await expect(project.content.read(file)).resolves.toMatchObject({
                text: '# نور و سایه در حیاط کوچک\n',
            });
            const versions = await new BookHistory(
                project.database.queries,
            ).versions(file);
            expect(versions).toMatchObject([
                { author: AUTHOR, kind: RevisionKind.Created },
            ]);
            const { chapters } = await buildSuccessfully(project);
            expect(chapters[3]).toMatchObject({ file, planned: false });
        });

        it('refuses an edit based on an old manifest and writes nothing', async () => {
            const current = await project.content.read(MANIFEST_FILE);
            const outcome = await editor.apply(
                {
                    entry: {
                        kind: EntryKind.Chapter,
                        title: 'باغ شب',
                        write: true,
                    },
                    op: StructureOp.Insert,
                    placement: { position: Position.End },
                },
                { expect: {}, manifestSha: '0'.repeat(64) },
                AUTHOR,
            );

            expect(outcome.status).toBe(EditStatus.Conflict);
            await expect(project.content.read(MANIFEST_FILE)).resolves.toEqual(
                current,
            );
        });
    },
);
