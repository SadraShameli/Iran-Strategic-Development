import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import 'server-only';

import {
    allowedPath,
    ContentStore,
    type SaveResult,
} from '~/server/book/ContentStore';
import { db, type Queries } from '~/server/db';
import { bookFiles, bookRevisions, RevisionKind } from '~/server/db/schema';

export enum RestoreStatus {
    Missing = 'missing',
}

export interface BookVersion {
    readonly author: string;
    readonly date: string;
    readonly kind: RevisionKind;
    readonly revision: string;
    readonly subject: string;
}

export interface RestoreRequest {
    readonly author: string;
    readonly expectedSha: null | string;
    readonly file: string;
    readonly revision: string;
}

export interface VersionDiff {
    readonly after: null | string;
    readonly before: null | string;
    readonly file: string;
    readonly from: string;
    readonly to: null | string;
}

const MOST_VERSIONS = 200;
const SUBJECTS: Readonly<Record<RevisionKind, string>> = {
    [RevisionKind.Created]: 'Created',
    [RevisionKind.Imported]: 'Imported',
    [RevisionKind.Removed]: 'Removed',
    [RevisionKind.Restored]: 'Restored an earlier version',
    [RevisionKind.Saved]: 'Saved',
};

export class BookHistory {
    readonly #store: ContentStore;

    constructor(private readonly database: Queries = db) {
        this.#store = new ContentStore(database);
    }

    async #revisionText(
        file: string,
        revision: string,
    ): Promise<null | string> {
        const [row] = await this.database
            .select({ text: bookRevisions.text })
            .from(bookRevisions)
            .where(
                and(
                    eq(bookRevisions.path, file),
                    eq(bookRevisions.id, revision),
                ),
            );
        return row?.text ?? null;
    }

    async #text(file: string, revision: null | string): Promise<null | string> {
        if (revision !== null) return this.#revisionText(file, revision);
        const current = await this.#store.read(file);
        return current?.text ?? null;
    }

    async diff(
        file: string,
        from: string,
        to: null | string,
    ): Promise<VersionDiff> {
        const allowed = allowedPath(file);
        const [before, after] = await Promise.all([
            this.#text(allowed, from),
            this.#text(allowed, to),
        ]);
        return { after, before, file: allowed, from, to };
    }

    async removedFiles(): Promise<string[]> {
        const rows = await this.database
            .selectDistinct({ path: bookRevisions.path })
            .from(bookRevisions)
            .leftJoin(bookFiles, eq(bookFiles.path, bookRevisions.path))
            .where(isNull(bookFiles.path))
            .orderBy(asc(bookRevisions.path));
        return rows.map(({ path }) => path);
    }

    async restore({
        author,
        expectedSha,
        file,
        revision,
    }: RestoreRequest): Promise<
        SaveResult | { readonly status: RestoreStatus.Missing }
    > {
        const allowed = allowedPath(file);
        const text = await this.#revisionText(allowed, revision);
        return text === null
            ? { status: RestoreStatus.Missing }
            : this.#store.write(allowed, text, expectedSha, {
                  author,
                  kind: RevisionKind.Restored,
              });
    }

    async versions(file: string): Promise<BookVersion[]> {
        const rows = await this.database
            .select({
                author: bookRevisions.author,
                createdAt: bookRevisions.createdAt,
                id: bookRevisions.id,
                kind: bookRevisions.kind,
            })
            .from(bookRevisions)
            .where(eq(bookRevisions.path, allowedPath(file)))
            .orderBy(desc(bookRevisions.createdAt))
            .limit(MOST_VERSIONS);
        return rows.map(({ author, createdAt, id, kind }) => ({
            author,
            date: createdAt.toISOString(),
            kind,
            revision: id,
            subject: SUBJECTS[kind],
        }));
    }
}
