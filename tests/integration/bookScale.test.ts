import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    type BookProject,
    buildSuccessfully,
    canBuildBooks,
    PROJECT_TIMEOUT_MS,
    startProject,
} from '~tests/stubs/bookProject';

import { HALF_SPACE } from '~/lib/book/characters';
import { chapterLabel, partLabel } from '~/lib/book/labels';
import { Outline } from '~/lib/book/outline';
import { resolveSelector, SelectorKind } from '~/lib/book/selector';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

const PARTS = 10;
const CHAPTERS_PER_PART = 15;

function manifest(): string {
    const lines = [
        'title: کتابی بزرگ',
        'firstChapter: 0',
        'contents:',
        '    - planned: درآمد',
    ];
    for (let part = 1; part <= PARTS; part += 1) {
        lines.push(`    - part: بخش آزمایشی ${part}`, '      chapters:');
        for (let chapter = 1; chapter <= CHAPTERS_PER_PART; chapter += 1) {
            lines.push(`          - planned: فصل آزمایشی ${part}-${chapter}`);
        }
        if (part % 3 === 0) {
            lines.push(
                `    - note: یادداشت ${part}`,
                `      planned: عنوان ${part}`,
            );
        }
        if (part % 4 === 0) lines.push(`    - planned: فصل مستقل ${part}`);
    }
    lines.push('    - extra.md');
    return `${lines.join('\n')}\n`;
}

const EXTRA = '# فصل پایانی\n\nمتن.\n\n## بند\n\nمتن دیگر.\n';

describe.skipIf(!(await canBuildBooks()))(
    'a book with more than 150 chapters (needs Docker and Typst)',
    () => {
        let project: BookProject;
        let snapshot: BookSnapshot;

        beforeAll(async () => {
            project = await startProject({
                'book.yml': manifest(),
                'extra.md': EXTRA,
            });
            snapshot = await buildSuccessfully(project);
        }, PROJECT_TIMEOUT_MS);

        afterAll(async () => {
            await project.stop();
        }, PROJECT_TIMEOUT_MS);

        it('builds with consistent, unique labels and no outline warnings', () => {
            const numbers = snapshot.chapters.map((chapter) => chapter.number);

            expect(bookSnapshotSchema.parse(snapshot)).toEqual(snapshot);
            expect(snapshot.build.diagnostics).toEqual([]);
            expect(snapshot.chapters).toHaveLength(154);
            expect(numbers).toEqual(
                Array.from({ length: 154 }, (_, index) => index),
            );
            expect(snapshot.chapters.map((chapter) => chapter.label)).toEqual(
                numbers.map((number) => chapterLabel(number)),
            );
            expect(
                new Set(snapshot.chapters.map((chapter) => chapter.label)).size,
            ).toBe(154);
            expect(snapshot.chapters[153]).toMatchObject({
                label: `فصل صد و پنجاه${HALF_SPACE}وسوم`,
                part: null,
                title: 'فصل پایانی',
            });
            expect(snapshot.chapters[153]?.sections).toHaveLength(1);
        });

        it('keeps every planned title, so Typst and TypeScript agree on every label', () => {
            const { chapters } = snapshot;

            expect(chapters[16]?.title).toBe('فصل آزمایشی 2-1');
            expect(chapters[152]?.title).toBe('فصل آزمایشی 10-15');
            expect(
                chapters.filter((chapter) => chapter.part === null),
            ).toHaveLength(4);
        });

        it('lists parts, notes and standalone chapters in book order', () => {
            expect(snapshot.parts.map((part) => part.label)).toEqual(
                Array.from({ length: PARTS }, (_, index) =>
                    partLabel(index + 1),
                ),
            );
            expect(snapshot.notes.map((note) => note.label)).toEqual([
                'یادداشت 3',
                'یادداشت 6',
                'یادداشت 9',
            ]);
            expect(snapshot.entries).toHaveLength(1 + PARTS + 3 + 2 + 1);
            expect(snapshot.entries.at(-1)).toEqual({
                kind: EntryKind.Chapter,
                number: 153,
            });
        });

        it('finds the pages of a chapter past a hundred', () => {
            const pages = resolveSelector(
                { chapter: 120, kind: SelectorKind.Chapter },
                Outline.fromSnapshot(snapshot),
            );

            expect(pages.length).toBe(1);
            expect(pages.start).toBeGreaterThan(120);
        });
    },
);
