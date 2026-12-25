import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { BookSnapshot } from '~/lib/book/snapshot';

import { BuildState } from '~/lib/book/snapshot';
import { BookBuilder } from '~/server/book/BookBuilder';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { ContentStore } from '~/server/book/ContentStore';
import { Exporter } from '~/server/book/Exporter';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

import {
    importContent,
    REPOSITORY,
    type SampleDatabase,
    startEmptyDatabase,
    startSampleDatabase,
} from './sampleBook';
import { ThrowawayPostgres } from './ThrowawayPostgres';

export interface BookProject {
    readonly builder: BookBuilder;
    readonly content: ContentStore;
    readonly database: SampleDatabase;
    readonly exporter: Exporter;
    readonly output: string;
    readonly snapshots: SnapshotStore;
    readonly stop: () => Promise<void>;
    readonly workspace: BookWorkspace;
}

export const PROJECT_TIMEOUT_MS = 180_000;

export async function buildSuccessfully({
    builder,
    snapshots,
}: BookProject): Promise<BookSnapshot> {
    const build = await builder.build();
    const snapshot = await snapshots.read();
    if (snapshot === null || build.state !== BuildState.Succeeded) {
        throw new Error(JSON.stringify(build.diagnostics));
    }
    return snapshot;
}

export async function canBuildBooks(): Promise<boolean> {
    const [isDockerReady, typst] = await Promise.all([
        ThrowawayPostgres.isAvailable(),
        new TypstTool().find(),
    ]);
    return isDockerReady && typst !== null;
}

export async function importFiles(
    { queries }: SampleDatabase,
    files: Readonly<Record<string, string>>,
): Promise<void> {
    const folder = await mkdtemp(path.join(tmpdir(), 'invented-book-'));
    try {
        const writes = Object.entries(files).map(async ([name, text]) => {
            const target = path.join(folder, 'book', name);
            await mkdir(path.dirname(target), { recursive: true });
            await writeFile(target, text);
        });
        await Promise.all(writes);
        await importContent(queries, folder);
    } finally {
        await rm(folder, { force: true, recursive: true });
    }
}

export async function startProject(
    files?: Readonly<Record<string, string>>,
): Promise<BookProject> {
    const [database, output] = await Promise.all([
        files === undefined ? startSampleDatabase() : startEmptyDatabase(),
        outputFolder(),
    ]);
    const stop = async (): Promise<void> => {
        await Promise.all([
            database.stop(),
            rm(output, { force: true, recursive: true }),
        ]);
    };
    try {
        if (files !== undefined && Object.keys(files).length > 0) {
            await importFiles(database, files);
        }
    } catch (error) {
        await stop();
        throw error;
    }
    const workspace = new BookWorkspace(REPOSITORY, output);
    const snapshots = new SnapshotStore(output);
    const content = new ContentStore(database.queries);
    return {
        builder: new BookBuilder(workspace, snapshots, content),
        content,
        database,
        exporter: new Exporter(workspace, snapshots),
        output,
        snapshots,
        stop,
        workspace,
    };
}

function outputFolder(): Promise<string> {
    return mkdtemp(path.join(tmpdir(), 'book-output-'));
}
