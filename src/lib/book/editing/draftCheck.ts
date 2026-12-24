import { MANIFEST_CODE } from '~/lib/book/checks/bookCheckCodes';
import { BOOK_CHECKS, type BookUnderCheck } from '~/lib/book/checks/bookChecks';
import { type FindingDetail, type Severity } from '~/lib/book/checks/Check';
import { parseManifest } from '~/lib/book/manifest';
import { type Diagnostic } from '~/lib/book/snapshot';

export interface Draft {
    readonly file: string;
    readonly text: string;
}

export interface DraftProblem {
    readonly code: string;
    readonly detail?: FindingDetail;
    readonly file: string;
    readonly line?: number;
    readonly message: string;
    readonly severity: Severity;
}

export function checkDraft(book: BookUnderCheck, draft: Draft): DraftProblem[] {
    if (draft.file === book.manifestFile) {
        const { issues, manifest } = parseManifest(draft.text, draft.file);
        return manifest === null
            ? manifestProblems(issues, draft.file)
            : problemsFor(BOOK_CHECKS.run({ ...book, manifest }), draft.file);
    }
    const isListed = book.chapters.some(
        (chapter) => chapter.file === draft.file,
    );
    const chapters = isListed
        ? book.chapters.map((chapter) =>
              chapter.file === draft.file ? draft : chapter,
          )
        : [...book.chapters, draft];
    const contentFiles = book.contentFiles.includes(draft.file)
        ? book.contentFiles
        : [...book.contentFiles, draft.file];
    return problemsFor(
        BOOK_CHECKS.run({ ...book, chapters, contentFiles }),
        draft.file,
    );
}

export function manifestProblems(
    issues: readonly Diagnostic[],
    file: string,
): DraftProblem[] {
    return issues.map(({ detail, line, message, severity }) => ({
        code: MANIFEST_CODE,
        ...(detail && { detail }),
        file,
        ...(line !== undefined && { line }),
        message,
        severity,
    }));
}

function problemsFor(
    findings: ReturnType<typeof BOOK_CHECKS.run>,
    file: string,
): DraftProblem[] {
    return findings
        .filter((finding) => finding.file === file)
        .map(({ code, detail, line, message, severity }) => ({
            code,
            ...(detail && { detail }),
            file,
            ...(line !== undefined && { line }),
            message,
            severity,
        }));
}
