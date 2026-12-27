import path from 'node:path';
import 'server-only';

import { Severity } from '~/lib/book/checks/Check';
import { parseTypstDiagnostics } from '~/lib/book/diagnostics';
import {
    type BookSnapshot,
    type BuildInfo,
    BuildState,
    type Diagnostic,
} from '~/lib/book/snapshot';
import { sha256Of } from '~/server/book/atomicFiles';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { ContentStore } from '~/server/book/ContentStore';
import { type Manuscript, manuscriptShaOf } from '~/server/book/Manuscript';
import { fixPdfText } from '~/server/book/PdfTextFixer';
import { SnapshotBuilder } from '~/server/book/SnapshotBuilder';
import { DRAFT_PDF, SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';
import { captureError, FaultPlace } from '~/server/captureError';
import { withoutQuery } from '~/server/describeError';

interface Attempt {
    readonly manuscript: Manuscript;
    readonly sourceSha?: string;
    readonly started: number;
}

interface FailedAttempt {
    readonly at: number;
    readonly sourceSha: string;
}

declare global {
    var bookFailedAttempt: FailedAttempt | undefined;
}

const RETRY_AFTER_MS = 10 * 60 * 1000;

export class BookBuilder {
    static async open(): Promise<BookBuilder> {
        const workspace = await BookWorkspace.open();
        return new BookBuilder(
            workspace,
            SnapshotStore.sharedIn(workspace.outputDirectory),
        );
    }

    constructor(
        private readonly workspace: BookWorkspace,
        private readonly snapshots: SnapshotStore,
        private readonly content = new ContentStore(),
        private readonly typst = new TypstTool(),
        private readonly snapshotBuilder = new SnapshotBuilder(snapshots),
    ) {}

    async #attempt(attempt: Attempt): Promise<BookSnapshot> {
        const { manuscript } = attempt;
        const { issues, manifest, manifestSha } = manuscript.readManifest();
        if (manifest === null) return this.#failed(attempt, issues);
        const draft = await this.snapshots.newDraft();
        try {
            const diagnostics = await this.#compile(draft, manuscript);
            if (diagnostics.some(isError)) {
                return await this.#failed(attempt, diagnostics);
            }
            return await this.snapshotBuilder.succeeded(
                {
                    build: buildInfo(
                        attempt,
                        BuildState.Succeeded,
                        diagnostics,
                    ),
                    draft,
                    manuscript,
                },
                manifest,
                manifestSha,
            );
        } finally {
            await this.snapshots.discardDraft(draft);
        }
    }

    async #compile(
        draft: string,
        manuscript: Manuscript,
    ): Promise<Diagnostic[]> {
        await Promise.all([
            manuscript.writeTo(draft),
            this.workspace.copyTemplates(draft),
        ]);
        const output = path.join(draft, DRAFT_PDF);
        const { exitCode, stderr, stdout } = await this.typst.compile({
            ...this.workspace.typstProject(draft),
            isUrgent: true,
            output,
        });
        const diagnostics = parseTypstDiagnostics(
            `${stderr}\n${stdout}`.replaceAll(`${draft}${path.sep}`, ''),
        );
        if (exitCode === 0) {
            await fixPdfText(output);
            return diagnostics.filter((diagnostic) => !isError(diagnostic));
        }
        if (diagnostics.some(isError)) return diagnostics;
        const unexplained = `typst exited with code ${exitCode}`;
        captureError(
            new Error(unexplained),
            FaultPlace.Book,
            'The book could not be typeset',
        );
        return [...diagnostics, errorOf(unexplained)];
    }

    #failed(
        attempt: Attempt,
        diagnostics: readonly Diagnostic[],
    ): Promise<BookSnapshot> {
        return this.snapshotBuilder.failed(
            buildInfo(attempt, BuildState.Failed, diagnostics),
            attempt.manuscript,
        );
    }

    async #sourceSha(manuscriptSha: string): Promise<string> {
        return sha256Of(
            `${manuscriptSha}\n${await this.workspace.designSha()}`,
        );
    }

    async #lastBuildOf(sourceSha: string): Promise<BuildInfo | null> {
        const snapshot = await this.snapshots.read();
        if (snapshot?.build.sourceSha !== sourceSha) return null;
        const isMissing =
            snapshot.version !== null &&
            !(await this.snapshots.hasVersion(snapshot.version));
        return isMissing ? null : snapshot.build;
    }

    async build(): Promise<BuildInfo> {
        const started = performance.now();
        const manuscript = await this.content.manuscript();
        const sourceSha = await this.#sourceSha(manuscript.sha256);
        const last = await this.#lastBuildOf(sourceSha);
        if (last?.state === BuildState.Succeeded) return last;
        rememberFailure({ at: Date.now(), sourceSha });
        try {
            const { build } = await this.#attempt({
                manuscript,
                sourceSha,
                started,
            });
            if (build.state === BuildState.Succeeded) {
                rememberFailure(undefined);
            }
            return build;
        } catch (error) {
            captureError(
                error,
                FaultPlace.Book,
                'The book could not be typeset',
            );
            const { build } = await this.#failed({ manuscript, started }, [
                errorOf(
                    error instanceof Error
                        ? withoutQuery(error.message)
                        : 'Unknown error',
                ),
            ]);
            return build;
        }
    }

    async hasTriedCurrentText(): Promise<boolean> {
        const sourceSha = await this.#sourceSha(
            manuscriptShaOf(await this.content.shas()),
        );
        const failed = globalThis.bookFailedAttempt;
        const hasJustFailed =
            failed?.sourceSha === sourceSha &&
            Date.now() - failed.at < RETRY_AFTER_MS;
        return hasJustFailed || (await this.#lastBuildOf(sourceSha)) !== null;
    }
}

function buildInfo(
    { sourceSha, started }: Attempt,
    state: BuildState,
    diagnostics: readonly Diagnostic[],
): BuildInfo {
    return {
        diagnostics: [...diagnostics],
        durationMs: Math.round(performance.now() - started),
        finishedAt: new Date().toISOString(),
        ...(sourceSha !== undefined && { sourceSha }),
        state,
    };
}

function errorOf(message: string): Diagnostic {
    return { message, severity: Severity.Error };
}

function isError({ severity }: Diagnostic): boolean {
    return severity === Severity.Error;
}

function rememberFailure(bookFailedAttempt: FailedAttempt | undefined): void {
    Object.assign(globalThis, { bookFailedAttempt });
}
