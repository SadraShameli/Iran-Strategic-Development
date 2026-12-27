import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    type BookProject,
    buildSuccessfully,
    canBuildBooks,
    PROJECT_TIMEOUT_MS,
    startProject,
} from '~tests/stubs/bookProject';

import { hasNoBook } from '~/lib/book/newBook';
import { BookEditor, EditStatus } from '~/server/book/BookEditor';

describe.skipIf(!(await canBuildBooks()))(
    'a new installation (needs Docker and Typst)',
    () => {
        let project: BookProject;

        beforeAll(async () => {
            project = await startProject({});
        }, PROJECT_TIMEOUT_MS);

        afterAll(async () => {
            await project.stop();
        }, PROJECT_TIMEOUT_MS);

        it('goes from no book to a typeset first chapter', async () => {
            await project.builder.build();
            const before = await project.snapshots.read();
            if (before === null) throw new Error('expected a snapshot');

            expect(hasNoBook(before)).toBe(true);
            expect(before.book.title).toBe('');
            await expect(project.content.list()).resolves.toEqual([]);

            const outcome = await new BookEditor(
                project.database.queries,
            ).startBook({ chapter: 'خاک زنده', title: 'باغ من' }, 'Reader');
            const snapshot = await buildSuccessfully(project);

            expect(outcome.status).toBe(EditStatus.Saved);
            expect(hasNoBook(snapshot)).toBe(false);
            expect(snapshot.book.title).toBe('باغ من');
            expect(
                snapshot.chapters.map(({ label, title }) => [label, title]),
            ).toEqual([['فصل صفر', 'خاک زنده']]);
            expect(snapshot.book.pageCount).toBeGreaterThan(0);
        });
    },
);
