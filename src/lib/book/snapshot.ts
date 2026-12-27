import type { z } from 'zod';

import type { bookSnapshotSchema } from '~/lib/book/snapshotSchema';

import { isRecord } from '~/lib/guards';

export enum BlockKind {
    Heading = 'heading',
    Paragraph = 'paragraph',
    ListItem = 'list-item',
    Quote = 'quote',
    TableRow = 'table-row',
    Code = 'code',
}

export enum BuildState {
    Succeeded = 'succeeded',
    Failed = 'failed',
}

export enum EntryKind {
    Part = 'part',
    Chapter = 'chapter',
    Note = 'note',
}

export const SNAPSHOT_SCHEMA_VERSION = 2;
export const BUILDING_HEADER = 'X-Book-Building';
export const MEMBER_HEADER = 'X-Book-Member';
export const ORDER_HEADER = 'X-Book-Order';

export type BookInfo = BookSnapshot['book'];
export type BookSnapshot = z.infer<typeof bookSnapshotSchema>;
export type BuildInfo = BookSnapshot['build'];
export type Diagnostic = BuildInfo['diagnostics'][number];
export type PageSpan = SnapshotChapter['pages'];
export type SnapshotBlock = BookSnapshot['blocks'][number];
export type SnapshotChapter = BookSnapshot['chapters'][number];
export type SnapshotCheck = NonNullable<BookSnapshot['checks']>[number];
export type SnapshotEntry = BookSnapshot['entries'][number];
export type SnapshotNote = BookSnapshot['notes'][number];
export type SnapshotPart = BookSnapshot['parts'][number];
export type SnapshotSection = SnapshotChapter['sections'][number];

export function emptySnapshot(
    book: Omit<BookInfo, 'pageCount' | 'pageLabels'>,
    build: BuildInfo,
): BookSnapshot {
    return {
        blocks: [],
        book: { ...book, pageCount: 0, pageLabels: [] },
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
    };
}

export function isCurrentSnapshot(value: unknown): value is BookSnapshot {
    return isRecord(value) && value.schemaVersion === SNAPSHOT_SCHEMA_VERSION;
}

export function withBuild(
    snapshot: BookSnapshot,
    build: BuildInfo,
): BookSnapshot {
    return { ...snapshot, build };
}
