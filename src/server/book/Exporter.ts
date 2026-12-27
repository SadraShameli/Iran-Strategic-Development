import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

import { Outline } from '~/lib/book/outline';
import {
    type BookSelector,
    exportFileName,
    PageRange,
    resolveSelector,
    SelectorKind,
} from '~/lib/book/selector';
import { type BookSnapshot, type PageSpan } from '~/lib/book/snapshot';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { isFile, modifiedAt, pathsIn } from '~/server/book/files';
import { fixPdfText } from '~/server/book/PdfTextFixer';
import { EXPORTS_DIRECTORY, SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

export enum ExportStatus {
    Ready = 'ready',
    Stale = 'stale',
    Unknown = 'unknown',
}

export type ExportResult =
    | {
          readonly file: string;
          readonly name: string;
          readonly pages: PageSpan;
          readonly status: ExportStatus.Ready;
      }
    | { readonly message: string; readonly status: ExportStatus.Unknown }
    | { readonly status: ExportStatus.Stale };

export type ExportSelection =
    | { readonly chapter: number }
    | { readonly note: number }
    | { readonly pages: PageSpan };

interface Resolved {
    readonly name: string;
    readonly pages: PageRange;
}

const KEPT_EXPORTS = 12;
const VERSION_PREFIX = 12;

export class Exporter {
    static async open(): Promise<Exporter> {
        const workspace = await BookWorkspace.open();
        return new Exporter(
            workspace,
            SnapshotStore.sharedIn(workspace.outputDirectory),
        );
    }

    constructor(
        private readonly workspace: BookWorkspace,
        private readonly store: SnapshotStore,
        private readonly typst = new TypstTool(),
    ) {}

    async #compile(
        source: string,
        pages: PageRange,
        target: string,
    ): Promise<void> {
        const directory = path.dirname(target);
        await mkdir(directory, { recursive: true });
        const draft = path.join(directory, `.${randomUUID()}.pdf`);
        try {
            const { exitCode, stderr } = await this.typst.compile({
                ...this.workspace.typstProject(source),
                output: draft,
                pages: pages.toString(),
            });
            if (exitCode !== 0) {
                throw new Error(
                    `Exporting pages ${pages.toString()} failed: ${stderr.trim()}`,
                );
            }
            await fixPdfText(draft);
            await rename(draft, target);
        } finally {
            await rm(draft, { force: true });
        }
        await pruneExports(directory);
    }

    async export(selection: ExportSelection): Promise<ExportResult> {
        const snapshot = await this.store.read();
        const version = snapshot?.version ?? null;
        const source =
            version === null ? null : await this.store.sourceOf(version);
        if (snapshot === null || version === null || source === null) {
            return { status: ExportStatus.Stale };
        }
        let resolved: Resolved;
        try {
            resolved = resolve(snapshot, selection);
        } catch (error) {
            return {
                message: error instanceof Error ? error.message : String(error),
                status: ExportStatus.Unknown,
            };
        }
        const target = path.join(
            this.workspace.outputDirectory,
            EXPORTS_DIRECTORY,
            `${version.slice(0, VERSION_PREFIX)}-${resolved.name}`,
        );
        if (!(await isFile(target))) {
            await this.#compile(source, resolved.pages, target);
        }
        return {
            file: target,
            name: resolved.name,
            pages: { end: resolved.pages.end, start: resolved.pages.start },
            status: ExportStatus.Ready,
        };
    }
}

async function pruneExports(directory: string): Promise<void> {
    const files = await pathsIn(directory);
    const dated = await Promise.all(
        files
            .filter((file) => !path.basename(file).startsWith('.'))
            .map(async (file) => ({
                file,
                modified: (await modifiedAt(file)) ?? 0,
            })),
    );
    const stale = dated
        .toSorted((first, second) => second.modified - first.modified)
        .slice(KEPT_EXPORTS);
    await Promise.all(stale.map(({ file }) => rm(file, { force: true })));
}

function resolve(snapshot: BookSnapshot, selection: ExportSelection): Resolved {
    const selector = selectorOf(selection);
    return {
        name: exportFileName(selector),
        pages: resolveSelector(selector, Outline.fromSnapshot(snapshot)),
    };
}

function selectorOf(selection: ExportSelection): BookSelector {
    if ('chapter' in selection) {
        return { chapter: selection.chapter, kind: SelectorKind.Chapter };
    }
    if ('note' in selection) {
        return { kind: SelectorKind.Note, note: selection.note };
    }
    return {
        kind: SelectorKind.Pages,
        range: new PageRange(selection.pages.start, selection.pages.end),
    };
}
