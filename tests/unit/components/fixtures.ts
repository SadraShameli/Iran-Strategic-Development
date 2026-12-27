import { Severity } from '~/lib/book/checks/Check';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import {
    BlockKind,
    type BookSnapshot,
    BuildState,
    emptySnapshot,
    EntryKind,
    SNAPSHOT_SCHEMA_VERSION,
} from '~/lib/book/snapshot';

export const MANIFEST_SHA = 'd'.repeat(64);
export const VERSION_A = 'a'.repeat(64);
export const VERSION_B = 'b'.repeat(64);

export function failedSnapshot(): BookSnapshot {
    return sampleSnapshot({
        build: {
            diagnostics: [
                {
                    column: 5,
                    file: 'content/book/part-2/vision.md',
                    line: 12,
                    message: 'unknown variable: chapter',
                    severity: Severity.Error,
                },
                {
                    message: 'font fallback used for ←',
                    severity: Severity.Warning,
                },
            ],
            durationMs: 90,
            finishedAt: '2026-10-10T08:05:00.000Z',
            state: BuildState.Failed,
        },
    });
}

export function newInstallation(): BookSnapshot {
    return emptySnapshot(
        { title: '' },
        {
            diagnostics: [
                {
                    detail: { values: {}, variant: ManifestIssueCode.Missing },
                    file: 'content/book/book.yml',
                    message: 'The book manifest is missing',
                    severity: Severity.Error,
                },
            ],
            durationMs: 1,
            finishedAt: '2026-10-10T08:00:00.000Z',
            state: BuildState.Failed,
        },
    );
}

export function sampleSnapshot(
    overrides: Partial<BookSnapshot> = {},
): BookSnapshot {
    return {
        blocks: [
            {
                chapter: 6,
                id: 'c6-b1',
                kind: BlockKind.Heading,
                line: 1,
                note: null,
                pages: { end: 12, start: 12 },
                sectionId: 'c6-s1',
                text: 'آغاز فصل',
            },
            {
                chapter: 6,
                id: 'c6-b2',
                kind: BlockKind.Paragraph,
                line: 3,
                note: null,
                pages: { end: 13, start: 12 },
                sectionId: 'c6-s1',
                text: 'طرح باغچه‌ای آینده شهر',
            },
            {
                chapter: null,
                id: 'n1-b1',
                kind: BlockKind.Paragraph,
                line: 2,
                note: 1,
                pages: { end: 11, start: 11 },
                sectionId: null,
                text: 'روش این کتاب باغچه را از خاک شهر آغاز می‌کند',
            },
        ],
        book: {
            pageCount: 60,
            pageLabels: [],
            subtitle: 'راهنمای باغچه‌های کوچک',
            title: 'باغبانی در شهر',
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
                pages: { end: 1, start: 1 },
                part: null,
                planned: true,
                sections: [],
                title: 'پیش از کاشت',
                words: 0,
            },
            {
                label: 'فصل نخست',
                number: 1,
                pages: { end: 10, start: 3 },
                part: 1,
                planned: true,
                sections: [],
                title: 'سیمای باغچه‌های شهر',
                words: 0,
            },
            {
                file: 'content/book/part-2/vision.md',
                label: 'فصل ششم',
                modifiedAt: '2026-10-10T07:55:00.000Z',
                number: 6,
                pages: { end: 39, start: 12 },
                part: null,
                planned: false,
                sections: [
                    {
                        id: 'c6-s1',
                        level: 2,
                        page: 12,
                        title: 'آغاز فصل',
                        top: 120.5,
                    },
                    {
                        id: 'c6-s2',
                        level: 3,
                        page: 30,
                        title: 'پشت‌بام',
                        top: 80,
                    },
                ],
                title: 'پشت‌بام سبز شهر',
                words: 12_000,
            },
            {
                label: 'فصل هفتم',
                number: 7,
                pages: { end: 60, start: 41 },
                part: 2,
                planned: true,
                sections: [],
                title: 'برداشت محصول',
                words: 0,
            },
        ],
        entries: [
            { kind: EntryKind.Chapter, number: 0 },
            { kind: EntryKind.Part, number: 1 },
            { kind: EntryKind.Note, number: 1 },
            { kind: EntryKind.Chapter, number: 6 },
            { kind: EntryKind.Part, number: 2 },
        ],
        manifestSha: MANIFEST_SHA,
        notes: [
            {
                file: 'content/book/part-1/method-note.md',
                label: 'یادداشت گیاه‌شناختی',
                number: 1,
                pages: { end: 11, start: 11 },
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
                title: 'خاک و آب',
            },
            { label: 'بخش دوم', number: 2, page: 40, title: 'پشت‌بام' },
        ],
        schemaVersion: SNAPSHOT_SCHEMA_VERSION,
        stats: {
            chapters: 4,
            characters: 70_000,
            notes: 1,
            plannedChapters: 2,
            sections: 2,
            words: 12_900,
        },
        version: VERSION_A,
        ...overrides,
    };
}

export function translatedSnapshot(
    snapshot: BookSnapshot = sampleSnapshot(),
): BookSnapshot {
    const named = (en: string, nl: string) => ({ titles: { en, nl } });
    return {
        ...snapshot,
        book: {
            ...snapshot.book,
            ...named('Gardening in the city', 'Tuinieren in de stad'),
            subtitles: { en: 'A guide', nl: 'Een gids' },
            volumes: { en: 'Volume one', nl: 'Deel een' },
        },
        chapters: snapshot.chapters.map((chapter) => ({
            ...chapter,
            ...named(
                `Garden ${String(chapter.number)}`,
                `Tuin ${String(chapter.number)}`,
            ),
        })),
        notes: snapshot.notes.map((note) => ({
            ...note,
            ...named('From soil to pot', 'Van grond tot pot'),
            labels: { en: 'Botanical note', nl: 'Botanische notitie' },
        })),
        parts: snapshot.parts.map((part) => ({
            ...part,
            ...named(
                `Bed ${String(part.number)}`,
                `Perk ${String(part.number)}`,
            ),
        })),
    };
}

export function withChapterBefore(
    snapshot: BookSnapshot,
    number: number,
): BookSnapshot {
    const chapters = snapshot.chapters.map((chapter) =>
        chapter.number >= number
            ? { ...chapter, number: chapter.number + 1 }
            : chapter,
    );
    const inserted = {
        label: 'فصل تازه',
        number,
        pages: { end: 11, start: 11 },
        part: null,
        planned: true,
        sections: [],
        title: 'فصلی تازه',
        words: 0,
    };
    return {
        ...snapshot,
        chapters: [
            ...chapters.filter((chapter) => chapter.number < number),
            inserted,
            ...chapters.filter((chapter) => chapter.number > number),
        ],
        entries: snapshot.entries.flatMap((entry) => {
            if (entry.kind !== EntryKind.Chapter || entry.number < number) {
                return [entry];
            }
            const shifted = { ...entry, number: entry.number + 1 };
            return entry.number === number
                ? [{ kind: EntryKind.Chapter, number }, shifted]
                : shifted;
        }),
        manifestSha: 'e'.repeat(64),
    };
}
