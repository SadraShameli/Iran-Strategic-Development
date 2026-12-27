import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

import type { BookUnderCheck } from '~/lib/book/checks/bookChecks';
import { Severity } from '~/lib/book/checks/Check';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import { compareText } from '~/lib/book/compareText';
import {
    CONTENT_DIRECTORY,
    MANIFEST_FILE,
} from '~/lib/book/editing/contentPath';
import { withoutTranslations } from '~/lib/book/editing/manifestEdits';
import {
    type BookManifest,
    type ManifestResult,
    parseManifest,
    writtenEntries,
} from '~/lib/book/manifest';
import type { Diagnostic } from '~/lib/book/snapshot';
import { sha256Of } from '~/server/book/atomicFiles';

export interface BookCheckInput {
    readonly issues: readonly Diagnostic[];
    readonly manifestSha: null | string;
    readonly subject: BookUnderCheck | null;
}

export type ManifestRead =
    | (ManifestResult & {
          readonly manifest: BookManifest;
          readonly manifestSha: string;
      })
    | (ManifestResult & {
          readonly manifest: null;
          readonly manifestSha: null | string;
      });

export interface ManuscriptFile {
    readonly path: string;
    readonly sha256: string;
    readonly text: string;
    readonly updatedAt: Date;
}

export class Manuscript {
    readonly #files: ReadonlyMap<string, ManuscriptFile>;

    constructor(files: readonly ManuscriptFile[]) {
        this.#files = new Map(files.map((file) => [file.path, file]));
    }

    #written(
        manifest: BookManifest,
        valueOf: (file: ManuscriptFile) => string,
    ): Map<string, string> {
        return new Map(
            writtenEntries(manifest).flatMap((entry) => {
                const file = this.#files.get(
                    `${CONTENT_DIRECTORY}/${entry.file}`,
                );
                return file === undefined
                    ? []
                    : [[entry.file, valueOf(file)] as const];
            }),
        );
    }

    get chapterFiles(): string[] {
        return chapterFilesOf(this.#files.keys().toArray());
    }

    get isEmpty(): boolean {
        return this.#files.size === 0;
    }

    get sha256(): string {
        return manuscriptShaOf(
            new Map(
                this.#files
                    .values()
                    .map((file) => [file.path, file.sha256] as const),
            ),
        );
    }

    chapterSources(manifest: BookManifest): Map<string, string> {
        return this.#written(manifest, ({ text }) => text);
    }

    modifiedTimes(manifest: BookManifest): Map<string, string> {
        return this.#written(manifest, ({ updatedAt }) =>
            updatedAt.toISOString(),
        );
    }

    readManifest(): ManifestRead {
        const file = this.#files.get(MANIFEST_FILE);
        if (file === undefined) {
            return {
                issues: [
                    {
                        detail: {
                            values: {},
                            variant: ManifestIssueCode.Missing,
                        },
                        file: MANIFEST_FILE,
                        message: `The book manifest is missing; create ${MANIFEST_FILE}`,
                        severity: Severity.Error,
                    },
                ],
                manifest: null,
                manifestSha: null,
            };
        }
        return {
            ...parseManifest(file.text, MANIFEST_FILE),
            manifestSha: file.sha256,
        };
    }

    underCheck(): BookCheckInput {
        const { issues, manifest, manifestSha } = this.readManifest();
        if (manifest === null) return { issues, manifestSha, subject: null };
        const sources = this.chapterSources(manifest);
        return {
            issues: [],
            manifestSha,
            subject: {
                chapters: writtenEntries(manifest).map(({ file }) => ({
                    file: `${CONTENT_DIRECTORY}/${file}`,
                    text: sources.get(file) ?? null,
                })),
                contentFiles: this.chapterFiles,
                manifest,
                manifestFile: MANIFEST_FILE,
            },
        };
    }

    async writeTo(folder: string): Promise<void> {
        await Promise.all(
            this.#files.values().map(async (file) => {
                const target = path.join(folder, ...file.path.split('/'));
                await mkdir(path.dirname(target), { recursive: true });
                await writeFile(
                    target,
                    file.path === MANIFEST_FILE
                        ? withoutTranslations(file.text)
                        : file.text,
                );
            }),
        );
    }
}

export function chapterFilesOf(paths: readonly string[]): string[] {
    return paths.filter((file) => file !== MANIFEST_FILE).toSorted(compareText);
}

export function manuscriptShaOf(shas: ReadonlyMap<string, string>): string {
    return sha256Of(
        [...shas]
            .map(([file, sha256]) => `${sha256}  ${file}\n`)
            .toSorted(compareText)
            .join(''),
    );
}
