import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    type BookProject,
    buildSuccessfully,
    canBuildBooks,
    PROJECT_TIMEOUT_MS,
    startProject,
} from '~tests/stubs/bookProject';

import { BookSearch } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import type { BookSnapshot } from '~/lib/book/snapshot';
import { HighlightService } from '~/server/book/HighlightService';
import { PdfReader } from '~/server/book/PdfReader';

function hitsOf(snapshot: BookSnapshot, query: string, mode: MatchMode) {
    return new BookSearch(snapshot.blocks).search({
        limit: Infinity,
        mode,
        query,
    }).hits;
}

describe.skipIf(!(await canBuildBooks()))(
    'searching the sample book (needs Docker and Typst)',
    () => {
        let project: BookProject;
        let snapshot: BookSnapshot;
        let highlights: HighlightService;

        beforeAll(async () => {
            project = await startProject();
            snapshot = await buildSuccessfully(project);
            highlights = new HighlightService(
                project.workspace,
                project.snapshots,
            );
        }, PROJECT_TIMEOUT_MS);

        afterAll(async () => {
            await project.stop();
        }, PROJECT_TIMEOUT_MS);

        const highlighted = async (query: string, mode: MatchMode) => {
            const result = await highlights.highlight(
                { mode, query, version: snapshot.version ?? '' },
                new AbortController().signal,
            );
            if (result === null)
                throw new Error(`nothing to highlight: ${query}`);
            return result;
        };

        it.each(['خاک', 'ریحان', 'گوجه‌فرنگی', 'باغ شهری', '200', 'پوشال'])(
            'finds as many whole-word matches for «%s» as Typst highlights',
            async (query) => {
                const matches = hitsOf(
                    snapshot,
                    query,
                    MatchMode.WholeWord,
                ).reduce((sum, hit) => sum + hit.matchCount, 0);

                const { hits } = await highlighted(query, MatchMode.WholeWord);

                expect(matches).toBeGreaterThan(0);
                expect(hits).toHaveLength(matches);
            },
        );

        it('highlights a table header again on the page where the table continues', async () => {
            const chapter = snapshot.chapters[4];
            if (chapter === undefined) throw new Error('expected chapter four');
            const matches = hitsOf(snapshot, 'گلدان', MatchMode.WholeWord)
                .filter((hit) => hit.chapter === chapter.number)
                .reduce((sum, hit) => sum + hit.matchCount, 0);

            const { hits } = await highlighted('گلدان', MatchMode.WholeWord);
            const located = hits.filter(
                ({ page }) =>
                    page >= chapter.pages.start && page <= chapter.pages.end,
            );

            expect(located).toHaveLength(matches + 1);
        });

        it('finds matches in chapters, the note, tables and quotes alike', () => {
            const hits = hitsOf(snapshot, 'گلدان', MatchMode.Substring);

            expect(new Set(hits.map(({ chapter }) => chapter))).toEqual(
                new Set([0, 1, 2, 4, 5, null]),
            );
            expect(hits.some(({ note }) => note === 1)).toBe(true);
            expect(new Set(hits.map(({ kind }) => kind)).size).toBeGreaterThan(
                3,
            );
        });

        it('highlights without moving a single heading', async () => {
            const result = await highlighted('گلدان', MatchMode.Substring);
            const reader = new PdfReader();

            const [plain, marked] = await Promise.all([
                reader.read(
                    project.snapshots.pdfPath(snapshot.version ?? '') ?? '',
                ),
                reader.read(project.snapshots.pdfPath(result.pdf) ?? ''),
            ]);

            expect(result.hits.length).toBeGreaterThan(20);
            expect(marked.pageCount).toBe(plain.pageCount);
            expect(marked.bookmarks).toEqual(plain.bookmarks);
        });

        it('answers a word the book does not have with the plain PDF', async () => {
            await expect(
                highlighted('زیردریایی', MatchMode.Substring),
            ).resolves.toEqual({ hits: [], pdf: snapshot.version });
        });
    },
);
