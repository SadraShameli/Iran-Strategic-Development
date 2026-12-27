import { randomUUID } from 'node:crypto';

import { and, desc, eq, sql } from 'drizzle-orm';
import 'server-only';

import { contentPathOf, MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { RevisionKind } from '~/lib/book/revisionKind';
import { sha256Of } from '~/server/book/atomicFiles';
import { chapterFilesOf, Manuscript } from '~/server/book/Manuscript';
import { db, type Queries } from '~/server/db';
import { bookFiles, bookRevisions } from '~/server/db/schema';

export enum SaveStatus {
    Conflict = 'conflict',
    Saved = 'saved',
}

export interface Change {
    readonly author: string;
    readonly kind: RevisionKind;
    readonly madeAt?: Date;
}

export interface ContentFile {
    readonly file: string;
    readonly sha256: string;
    readonly text: string;
}

export type SaveResult =
    | {
          readonly current: null | Omit<ContentFile, 'file'>;
          readonly file: string;
          readonly status: SaveStatus.Conflict;
      }
    | {
          readonly file: string;
          readonly sha256: string;
          readonly status: SaveStatus.Saved;
      };

type Stored = Omit<ContentFile, 'file'>;

const TITLE_LINE = String.raw`(?n)^#[\t ]+.+$`;

export class ContentPathError extends Error {
    constructor(file: string) {
        super(`${file} is not a chapter file or book.yml inside content/book`);
        this.name = 'ContentPathError';
    }
}

export class ContentStore {
    constructor(private readonly database: Queries = db) {}

    async discard(
        file: string,
        sha256: string,
        author: string,
    ): Promise<boolean> {
        const path = allowedPath(file);
        return this.database.transaction(async (transaction) => {
            const removed = await transaction
                .delete(bookFiles)
                .where(
                    and(eq(bookFiles.path, path), eq(bookFiles.sha256, sha256)),
                )
                .returning({ path: bookFiles.path });
            if (removed.length === 0) return false;
            await transaction.insert(bookRevisions).values({
                author,
                id: newRevisionId(),
                kind: RevisionKind.Removed,
                path,
            });
            return true;
        });
    }

    async earlierText(file: string, sha256: string): Promise<null | string> {
        const path = allowedPath(file);
        const [row] = await this.database
            .select({ text: bookRevisions.text })
            .from(bookRevisions)
            .where(
                and(
                    eq(bookRevisions.path, path),
                    eq(bookRevisions.sha256, sha256),
                ),
            )
            .orderBy(desc(bookRevisions.createdAt))
            .limit(1);
        return row?.text ?? null;
    }

    async isEmpty(): Promise<boolean> {
        const files = await this.shas();
        return files.size === 0;
    }

    async list(): Promise<string[]> {
        const files = await this.shas();
        return [
            ...(files.has(MANIFEST_FILE) ? [MANIFEST_FILE] : []),
            ...chapterFilesOf(files.keys().toArray()),
        ];
    }

    async lock(file: string): Promise<ContentFile | null> {
        const path = allowedPath(file);
        const stored = await lockedFile(this.database, path);
        return stored === null ? null : { file: path, ...stored };
    }

    async manuscript(): Promise<Manuscript> {
        return new Manuscript(
            await this.database
                .select({
                    path: bookFiles.path,
                    sha256: bookFiles.sha256,
                    text: bookFiles.text,
                    updatedAt: bookFiles.updatedAt,
                })
                .from(bookFiles),
        );
    }

    async read(file: string): Promise<ContentFile | null> {
        const path = allowedPath(file);
        const [row] = await this.database
            .select({ sha256: bookFiles.sha256, text: bookFiles.text })
            .from(bookFiles)
            .where(eq(bookFiles.path, path));
        return row === undefined ? null : { file: path, ...row };
    }

    async shaOf(file: string): Promise<null | string> {
        const path = allowedPath(file);
        const [row] = await this.database
            .select({ sha256: bookFiles.sha256 })
            .from(bookFiles)
            .where(eq(bookFiles.path, path));
        return row?.sha256 ?? null;
    }

    async shas(): Promise<Map<string, string>> {
        const rows = await this.database
            .select({ path: bookFiles.path, sha256: bookFiles.sha256 })
            .from(bookFiles);
        return new Map(rows.map((row) => [row.path, row.sha256]));
    }

    async titles(): Promise<Manuscript> {
        return new Manuscript(
            await this.database
                .select({
                    path: bookFiles.path,
                    sha256: bookFiles.sha256,
                    text: sql<string>`case when ${bookFiles.path} = ${MANIFEST_FILE} then ${bookFiles.text} else coalesce(substring(${bookFiles.text} from ${TITLE_LINE}::text), '') end`,
                    updatedAt: bookFiles.updatedAt,
                })
                .from(bookFiles),
        );
    }

    async write(
        file: string,
        text: string,
        expectedSha: null | string,
        { author, kind, madeAt }: Change,
    ): Promise<SaveResult> {
        const path = allowedPath(file);
        const sha256 = sha256Of(text);
        const saved = { file: path, sha256, status: SaveStatus.Saved } as const;
        return this.database.transaction(async (transaction) => {
            const current = await lockedFile(transaction, path);
            if (current?.sha256 === sha256) return saved;
            if ((current?.sha256 ?? null) !== expectedSha) {
                return { current, file: path, status: SaveStatus.Conflict };
            }
            const row = {
                sha256,
                text,
                updatedAt: madeAt ?? sql`clock_timestamp()`,
                updatedBy: author,
            };
            if (current === null) {
                const created = await transaction
                    .insert(bookFiles)
                    .values({ ...row, path })
                    .onConflictDoNothing()
                    .returning({ path: bookFiles.path });
                if (created.length === 0) {
                    return {
                        current: await lockedFile(transaction, path),
                        file: path,
                        status: SaveStatus.Conflict,
                    };
                }
            } else {
                await transaction
                    .update(bookFiles)
                    .set(row)
                    .where(eq(bookFiles.path, path));
            }
            await transaction.insert(bookRevisions).values({
                author,
                id: newRevisionId(),
                kind,
                path,
                sha256,
                text,
            });
            return saved;
        });
    }
}

export function allowedPath(file: string): string {
    const allowed = contentPathOf(file);
    if (allowed === null) throw new ContentPathError(file);
    return allowed;
}

async function lockedFile(
    database: Queries,
    path: string,
): Promise<null | Stored> {
    const [row] = await database
        .select({ sha256: bookFiles.sha256, text: bookFiles.text })
        .from(bookFiles)
        .where(eq(bookFiles.path, path))
        .for('update');
    return row ?? null;
}

function newRevisionId(): string {
    return randomUUID().replaceAll('-', '');
}
