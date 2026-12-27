import {
    and,
    asc,
    desc,
    eq,
    inArray,
    isNotNull,
    isNull,
    sql,
} from 'drizzle-orm';
import 'server-only';

import {
    CONTENT_DIRECTORY,
    MANIFEST_FILE,
} from '~/lib/book/editing/contentPath';
import { type ChangeSummary, changeSummary } from '~/lib/book/editing/diffRows';
import {
    parseManifest,
    type WrittenChapter,
    writtenEntries,
    type WrittenNote,
} from '~/lib/book/manifest';
import { headingTitle } from '~/lib/book/markdown';
import { RevisionKind } from '~/lib/book/revisionKind';
import { EntryKind } from '~/lib/book/snapshot';
import {
    allowedPath,
    ContentStore,
    type SaveResult,
} from '~/server/book/ContentStore';
import { db, type Queries } from '~/server/db';
import { bookFiles, bookRevisions } from '~/server/db/schema';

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

export interface HistoryPage {
    readonly hasOlder: boolean;
    readonly versions: readonly ChangedVersion[];
}

export interface LooseTexts {
    readonly looseNotes: Readonly<Record<string, string>>;
    readonly titles: Readonly<Record<string, string>>;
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

interface ChangedVersion extends BookVersion {
    readonly change: ChangeSummary | null;
}

type ListedText = WrittenChapter | WrittenNote;

interface NamedText {
    readonly file: string;
    readonly text: null | string;
}

const INSIDE_BOOK = `${CONTENT_DIRECTORY}/`.length;
const VERSIONS_PER_PAGE = 30;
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

    async #lastTexts(files: readonly string[]): Promise<NamedText[]> {
        return this.database
            .selectDistinctOn([bookRevisions.path], {
                file: bookRevisions.path,
                text: bookRevisions.text,
            })
            .from(bookRevisions)
            .where(
                and(
                    inArray(bookRevisions.path, [...files]),
                    isNotNull(bookRevisions.text),
                ),
            )
            .orderBy(asc(bookRevisions.path), desc(bookRevisions.createdAt));
    }

    async #lastListings(
        files: readonly string[],
    ): Promise<ReadonlyMap<string, ListedText>> {
        const found = new Map<string, ListedText>();
        let wanted = files;
        for (let skipped = 0; wanted.length > 0; skipped += 1) {
            const naming = await this.#manifestsNaming(wanted, skipped);
            const texts = new Set(naming.map(({ text }) => text));
            const listed = new Map(
                [...texts].map((text) => [text, listedIn(text ?? '')]),
            );
            wanted = naming.flatMap(({ file, text }) => {
                const entry = listed
                    .get(text)
                    ?.find((candidate) => candidate.file === insideBook(file));
                if (entry === undefined) return [file];
                found.set(file, entry);
                return [];
            });
        }
        return found;
    }

    async #manifestsNaming(
        files: readonly string[],
        skipped: number,
    ): Promise<NamedText[]> {
        const nameInside = sql`substr(${bookFiles.path}, ${INSIDE_BOOK + 1})`;
        const manifest = this.database
            .select({ text: bookRevisions.text })
            .from(bookRevisions)
            .where(
                and(
                    eq(bookRevisions.path, MANIFEST_FILE),
                    sql`strpos(${bookRevisions.text}, ${nameInside}) > 0`,
                ),
            )
            .orderBy(desc(bookRevisions.createdAt))
            .limit(1)
            .offset(skipped)
            .as('manifest');
        return this.database
            .select({ file: bookFiles.path, text: manifest.text })
            .from(bookFiles)
            .crossJoinLateral(manifest)
            .where(inArray(bookFiles.path, [...files]));
    }

    async #noteLabels(
        files: readonly string[],
    ): Promise<Record<string, string>> {
        const listings = await this.#lastListings(files);
        return Object.fromEntries(
            [...listings].flatMap(([file, entry]) =>
                entry.kind === EntryKind.Note ? [[file, entry.label]] : [],
            ),
        );
    }

    async #storedTexts(files: readonly string[]): Promise<NamedText[]> {
        return this.database
            .select({ file: bookFiles.path, text: bookFiles.text })
            .from(bookFiles)
            .where(inArray(bookFiles.path, [...files]));
    }

    async #text(file: string, revision: null | string): Promise<null | string> {
        if (revision !== null) return this.#revisionText(file, revision);
        const current = await this.#store.read(file);
        return current?.text ?? null;
    }

    async #textsOf(
        versions: readonly BookVersion[],
    ): Promise<ReadonlyMap<string, null | string>> {
        const rows = await this.database
            .select({ id: bookRevisions.id, text: bookRevisions.text })
            .from(bookRevisions)
            .where(
                inArray(
                    bookRevisions.id,
                    versions.map(({ revision }) => revision),
                ),
            );
        return new Map(rows.map(({ id, text }) => [id, text]));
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

    async lastListing(file: string): Promise<ListedText | null> {
        const listings = await this.#lastListings([file]);
        return listings.get(file) ?? null;
    }

    async looseTexts(
        files: readonly string[],
        removed: readonly string[],
    ): Promise<LooseTexts> {
        const manifest = await this.#store.read(MANIFEST_FILE);
        const listed = new Set(
            listedIn(manifest?.text ?? '').map(({ file }) => file),
        );
        const isLoose = (file: string) =>
            file !== MANIFEST_FILE && !listed.has(insideBook(file));
        const loose = files.filter(isLoose);
        const [looseNotes, ...texts] = await Promise.all([
            this.#noteLabels(loose),
            this.#storedTexts(loose),
            this.#lastTexts(removed.filter(isLoose)),
        ]);
        return { looseNotes, titles: titlesIn(texts.flat()) };
    }

    async page(file: string, before?: string): Promise<HistoryPage> {
        const versions = await this.versions(file);
        const start =
            before === undefined
                ? 0
                : versions.findIndex(({ revision }) => revision === before) + 1;
        if (before !== undefined && start === 0) {
            return { hasOlder: false, versions: [] };
        }
        const end = start + VERSIONS_PER_PAGE;
        const shown = versions.slice(start, end + 1);
        const texts = await this.#textsOf(shown);
        const textOf = (version: BookVersion | undefined) =>
            version === undefined
                ? null
                : (texts.get(version.revision) ?? null);
        return {
            hasOlder: versions.length > end,
            versions: shown
                .slice(0, VERSIONS_PER_PAGE)
                .map((version, index) => ({
                    ...version,
                    change: changeOf(textOf(shown[index + 1]), textOf(version)),
                })),
        };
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
            .orderBy(desc(bookRevisions.createdAt));
        return rows.map(({ author, createdAt, id, kind }) => ({
            author,
            date: createdAt.toISOString(),
            kind,
            revision: id,
            subject: SUBJECTS[kind],
        }));
    }
}

function changeOf(
    before: null | string,
    after: null | string,
): ChangeSummary | null {
    return after === null ? null : changeSummary(before ?? '', after);
}

function insideBook(file: string): string {
    return file.slice(INSIDE_BOOK);
}

function listedIn(manifestText: string) {
    const { manifest } = parseManifest(manifestText, MANIFEST_FILE);
    return manifest === null ? [] : writtenEntries(manifest);
}

function titlesIn(texts: readonly NamedText[]): Record<string, string> {
    return Object.fromEntries(
        texts.flatMap(({ file, text }) => {
            const title = headingTitle(text ?? '');
            return title ? [[file, title]] : [];
        }),
    );
}
