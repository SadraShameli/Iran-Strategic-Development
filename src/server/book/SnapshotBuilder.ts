import path from 'node:path';
import 'server-only';

import type { BookManifest } from '~/lib/book/manifest';

import { buildSnapshot, checksFor } from '~/lib/book/buildSnapshot';
import { CONTENT_DIRECTORY } from '~/lib/book/editing/contentPath';
import {
    type BookInfo,
    type BookSnapshot,
    type BuildInfo,
} from '~/lib/book/snapshot';
import { sha256File } from '~/server/book/atomicFiles';
import { type Manuscript } from '~/server/book/Manuscript';
import { PdfReader } from '~/server/book/PdfReader';
import { DRAFT_PDF, type SnapshotStore } from '~/server/book/SnapshotStore';

export interface CompiledBook {
    readonly build: BuildInfo;
    readonly draft: string;
    readonly manuscript: Manuscript;
}

const UNTITLED_BOOK = 'Book';

export class SnapshotBuilder {
    constructor(
        private readonly store: SnapshotStore,
        private readonly reader = new PdfReader(),
    ) {}

    failed(build: BuildInfo, manuscript: Manuscript): Promise<BookSnapshot> {
        const { manifestSha, subject } = manuscript.underCheck();
        return this.store.writeBuild(
            build,
            bookInfoOf(subject?.manifest ?? null),
            {
                ...(subject !== null && { checks: checksFor(subject) }),
                ...(manifestSha !== null && { manifestSha }),
            },
        );
    }

    async succeeded(
        { build, draft, manuscript }: CompiledBook,
        manifest: BookManifest,
        manifestSha: string,
    ): Promise<BookSnapshot> {
        const pdfFile = path.join(draft, DRAFT_PDF);
        const [version, pdf] = await Promise.all([
            sha256File(pdfFile),
            this.reader.read(pdfFile),
        ]);
        const { snapshot, warnings } = buildSnapshot({
            build,
            builtAt: build.finishedAt,
            chapterSources: manuscript.chapterSources(manifest),
            contentDirectory: CONTENT_DIRECTORY,
            contentFiles: manuscript.chapterFiles,
            manifest,
            manifestSha,
            modifiedAt: manuscript.modifiedTimes(manifest),
            pdf,
            version,
        });
        const complete = {
            ...snapshot,
            build: {
                ...build,
                diagnostics: [...build.diagnostics, ...warnings],
            },
        };
        await this.store.adopt(draft, version);
        await this.store.write(complete);
        return complete;
    }
}

function bookInfoOf(
    manifest: BookManifest | null,
): Omit<BookInfo, 'pageCount' | 'pageLabels'> {
    if (manifest === null) return { title: UNTITLED_BOOK };
    return {
        ...(manifest.subtitle !== null && { subtitle: manifest.subtitle }),
        title: manifest.title,
        ...(manifest.volume !== null && { volume: manifest.volume }),
    };
}
