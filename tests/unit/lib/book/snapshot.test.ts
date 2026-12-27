import { describe, expect, it } from 'vitest';

import { Severity } from '~/lib/book/checks/Check';
import {
    BlockKind,
    type BookSnapshot,
    BuildState,
    emptySnapshot,
    EntryKind,
    isCurrentSnapshot,
    SNAPSHOT_SCHEMA_VERSION,
    withBuild,
} from '~/lib/book/snapshot';
import { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

const VERSION = 'a'.repeat(64);
const MANIFEST_SHA = 'd'.repeat(64);

function sample(): BookSnapshot {
    return {
        blocks: [
            {
                chapter: 6,
                id: 'c6-b1',
                kind: BlockKind.Paragraph,
                line: 3,
                note: null,
                pages: { end: 13, start: 12 },
                sectionId: 'c6-s1',
                text: 'گلدان‌های آینده شهر',
            },
            {
                chapter: null,
                id: 'n1-b1',
                kind: BlockKind.Heading,
                line: 1,
                note: 1,
                pages: { end: 7, start: 7 },
                sectionId: null,
                text: 'از خاک شهر تا انتخاب گلدان',
            },
        ],
        book: {
            pageCount: 211,
            pageLabels: ['۱', '۲'],
            subtitle: 'راهنمای کاشت در بالکن',
            title: 'دفترچه باغبان شهری',
            volume: 'جلد نخست',
        },
        build: {
            diagnostics: [],
            durationMs: 320,
            finishedAt: '2026-10-10T08:00:00.000Z',
            state: BuildState.Succeeded,
        },
        builtAt: '2026-10-10T08:00:00.000Z',
        chapters: [
            {
                label: 'فصل صفر',
                number: 0,
                pages: { end: 2, start: 2 },
                part: null,
                planned: true,
                sections: [],
                title: 'پیش از کاشت',
                words: 0,
            },
            {
                label: 'فصل نخست',
                number: 1,
                pages: { end: 3, start: 3 },
                part: 1,
                planned: true,
                sections: [],
                title: 'سیمای گلدان‌های شهر',
                words: 0,
            },
            {
                file: 'content/book/part-2/vision.md',
                label: 'فصل ششم',
                modifiedAt: '2026-10-10T07:30:00.000Z',
                number: 6,
                pages: { end: 60, start: 12 },
                part: 2,
                planned: false,
                sections: [
                    {
                        id: 'c6-s1',
                        level: 2,
                        page: 12,
                        title: 'آغاز فصل',
                        top: 120.5,
                    },
                ],
                title: 'پشت‌بام سبز شهر',
                words: 12_000,
            },
        ],
        checks: [
            {
                code: 'chapter-reference',
                file: 'content/book/part-2/vision.md',
                line: 40,
                message: 'mentions «فصل هفتم», which is now «فصل هفتم: اهداف»',
                severity: Severity.Warning,
            },
            {
                code: 'orphan-chapter-file',
                file: 'content/book/drafts/idea.md',
                message:
                    'is not listed in book.yml, so it is not part of the book',
                severity: Severity.Warning,
            },
        ],
        entries: [
            { kind: EntryKind.Chapter, number: 0 },
            { kind: EntryKind.Part, number: 1 },
            { kind: EntryKind.Note, number: 1 },
            { kind: EntryKind.Part, number: 2 },
        ],
        manifestSha: MANIFEST_SHA,
        notes: [
            {
                file: 'content/book/notes/method.md',
                label: 'یادداشت گیاه‌شناختی مستقل',
                number: 1,
                pages: { end: 11, start: 7 },
                planned: false,
                sections: [],
                title: 'از خاک شهر تا انتخاب گلدان',
                words: 900,
            },
        ],
        parts: [
            {
                label: 'بخش نخست',
                number: 1,
                page: 2,
                title: 'خاک‌شناسی باغچه‌های شهر',
            },
        ],
        schemaVersion: SNAPSHOT_SCHEMA_VERSION,
        stats: {
            chapters: 3,
            characters: 70_000,
            notes: 1,
            plannedChapters: 2,
            sections: 1,
            words: 12_900,
        },
        version: VERSION,
    };
}

describe('bookSnapshotSchema', () => {
    it('accepts a complete snapshot', () => {
        expect(bookSnapshotSchema.parse(sample())).toEqual(sample());
    });

    it('accepts diagnostics with and without a location', () => {
        const snapshot = withBuild(sample(), {
            diagnostics: [
                {
                    column: 5,
                    file: 'content/book/part-2/vision.md',
                    line: 12,
                    message: 'unknown variable',
                    severity: Severity.Error,
                },
                { message: 'font fallback used', severity: Severity.Warning },
            ],
            durationMs: 90,
            finishedAt: '2026-10-10T08:01:00.000Z',
            state: BuildState.Failed,
        });

        expect(bookSnapshotSchema.safeParse(snapshot).success).toBe(true);
    });

    it.each([
        ['a version that is not a sha256', { version: 'abc' }],
        ['a book.yml sha that is not a sha256', { manifestSha: 'abc' }],
        [
            'a page range that runs backwards',
            {
                blocks: [
                    { ...sample().blocks[0], pages: { end: 1, start: 2 } },
                ],
            },
        ],
        [
            'an unknown block kind',
            { blocks: [{ ...sample().blocks[0], kind: 'image' }] },
        ],
        [
            'a page number of zero',
            {
                parts: [
                    { label: 'بخش نخست', number: 1, page: 0, title: 'بخش' },
                ],
            },
        ],
        ['another schema version', { schemaVersion: 1 }],
        [
            'a check without a file',
            {
                checks: [
                    { code: 'emoji', message: 'x', severity: Severity.Warning },
                ],
            },
        ],
        [
            'a block in both a chapter and a note',
            { blocks: [{ ...sample().blocks[0], note: 1 }] },
        ],
        [
            'a block in neither a chapter nor a note',
            { blocks: [{ ...sample().blocks[0], chapter: null }] },
        ],
        [
            'a negative chapter number',
            { entries: [{ kind: EntryKind.Chapter, number: -1 }] },
        ],
    ])('rejects %s', (_, override) => {
        expect(
            bookSnapshotSchema.safeParse({ ...sample(), ...override }).success,
        ).toBe(false);
    });
});

describe('bookSnapshotSchema and older snapshots', () => {
    it('still reads a snapshot written before checks, edit times and the book.yml sha existed', () => {
        const older: Partial<BookSnapshot> = sample();
        delete older.checks;
        delete older.manifestSha;

        expect(bookSnapshotSchema.safeParse(older).success).toBe(true);
    });
});

describe('isCurrentSnapshot', () => {
    it('knows the snapshots this version of the site understands', () => {
        expect(isCurrentSnapshot(sample())).toBe(true);
        expect(isCurrentSnapshot({ ...sample(), schemaVersion: 1 })).toBe(
            false,
        );
        expect(isCurrentSnapshot(null)).toBe(false);
        expect(isCurrentSnapshot([sample()])).toBe(false);
    });
});

describe('withBuild', () => {
    it('replaces only the build and keeps the last good book', () => {
        const failed = {
            diagnostics: [
                { message: 'syntax error', severity: Severity.Error },
            ],
            durationMs: 40,
            finishedAt: '2026-10-10T09:00:00.000Z',
            state: BuildState.Failed,
        };

        expect(withBuild(sample(), failed)).toEqual({
            ...sample(),
            build: failed,
        });
    });
});

describe('emptySnapshot', () => {
    it('describes a book that has never built, with no version yet', () => {
        const build = {
            diagnostics: [
                { message: 'syntax error', severity: Severity.Error },
            ],
            durationMs: 40,
            finishedAt: '2026-10-10T09:00:00.000Z',
            state: BuildState.Failed,
        };
        const empty = emptySnapshot({ title: 'راهنمای کاشت در بالکن' }, build);

        expect(empty).toEqual({
            blocks: [],
            book: {
                pageCount: 0,
                pageLabels: [],
                title: 'راهنمای کاشت در بالکن',
            },
            build,
            builtAt: null,
            chapters: [],
            entries: [],
            notes: [],
            parts: [],
            schemaVersion: SNAPSHOT_SCHEMA_VERSION,
            stats: {
                chapters: 0,
                characters: 0,
                notes: 0,
                plannedChapters: 0,
                sections: 0,
                words: 0,
            },
            version: null,
        });
        expect(bookSnapshotSchema.safeParse(empty).success).toBe(true);
    });
});
