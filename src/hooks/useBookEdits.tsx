'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import {
    type StructureOutcome,
    StructureOutcomeKind,
} from '~/components/editor/BookApi';
import { useEditing } from '~/components/editor/EditingProvider';
import { orderToEdit } from '~/components/snapshot/SnapshotClient';
import { toast } from '~/components/ui/toast';
import { useFailureToast } from '~/hooks/useFailureToast';
import { useSnapshot, useSnapshotClient } from '~/hooks/useSnapshot';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { editHref } from '~/lib/book/editing/editTargets';
import {
    type EntryRef,
    type ManifestGuard,
    StructureOp,
    type StructureOperation,
    type TextChange,
} from '~/lib/book/editing/structureEdits';
import type { NewBook } from '~/lib/book/newBook';
import { BuildState } from '~/lib/book/snapshot';
import { refusalText } from '~/lib/i18n/findingText';
import { useRouter } from '~/lib/i18n/navigation';
import { shownText } from '~/lib/i18n/shownBook';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';
import { reloadPage } from '~/lib/request/reloadPage';

export enum EditProblemKind {
    Failed = 'failed',
    Outdated = 'outdated',
    Refused = 'refused',
}

export interface BookEdits {
    readonly change: (
        operation: StructureOperation,
        guard: ManifestGuard,
        done: EditDone,
    ) => Promise<EditProblem | null>;
    readonly isBusy: boolean;
    readonly isReady: boolean;
    readonly manifestSha: null | string;
    readonly startBook: (book: NewBook) => Promise<EditProblem | null>;
    readonly startWriting: (
        ref: EntryRef,
        guard: ManifestGuard,
        title?: string,
    ) => Promise<EditProblem | null>;
    readonly tell: (problem: EditProblem) => void;
    readonly unsavedProblem: (file: string) => EditProblem | null;
    readonly waiting: string;
}

export type EditProblem =
    | { readonly error: unknown; readonly kind: EditProblemKind.Failed }
    | {
          readonly kind: EditProblemKind.Outdated | EditProblemKind.Refused;
          readonly text: string;
      };

interface EditDone {
    readonly entry: null | string;
    readonly isOpened?: boolean;
    readonly message: string;
    readonly place?: string;
}

type SavedEdit = Extract<
    StructureOutcome,
    { readonly kind: StructureOutcomeKind.Saved }
>;

const REBUILD_FIRST = 'edits.rebuildFirst' satisfies MessageKey<'editor'>;
const UPDATE_FAILED = 'edits.updateFailed' satisfies MessageKey<'editor'>;

const TIME_TO_UNDO_MS = 20_000;

export function useBookEdits(): BookEdits {
    const { api, drafts, isBusy, openText, runAlone, setChangedEntry } =
        useEditing();
    const snapshots = useSnapshotClient();
    const state = useSnapshot();
    const manifestSha = orderToEdit(state);
    const hasFailed =
        !state.isBuilding && state.snapshot?.build.state === BuildState.Failed;
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations('editor');
    const tChecks = useTranslations('checks');
    const showFailure = useFailureToast();
    return useMemo(() => {
        const refreshOpenText = async (text: null | TextChange) => {
            const open = openText.current;
            const isChanged =
                open?.file === MANIFEST_FILE || open?.file === text?.file;
            if (open !== null && isChanged) await open.refresh();
        };
        const edit = async (
            run: () => Promise<StructureOutcome>,
            onSaved: (saved: SavedEdit) => void,
        ): Promise<EditProblem | null> => {
            const answer = await runAlone(async () => {
                try {
                    const outcome = await run();
                    if (outcome.kind !== StructureOutcomeKind.Saved) {
                        return { problem: refused(outcome, tChecks) };
                    }
                    void snapshots.orderSaved(outcome.manifestSha);
                    await refreshOpenText(outcome.text);
                    onSaved(outcome);
                    return { problem: null };
                } catch (error) {
                    return {
                        problem: { error, kind: EditProblemKind.Failed },
                    } as const;
                }
            });
            return answer === null
                ? { kind: EditProblemKind.Refused, text: t(REBUILD_FIRST) }
                : answer.problem;
        };
        const tell = (problem: EditProblem) => {
            if (problem.kind === EditProblemKind.Failed) {
                showFailure(problem.error);
                return;
            }
            const isOutdated = problem.kind === EditProblemKind.Outdated;
            toast.error(problem.text, {
                ...(isOutdated && {
                    action: { label: t('edits.reload'), onClick: reloadPage },
                }),
            });
        };
        const unsavedProblem = (file: string): EditProblem | null =>
            drafts.list(file).length === 0
                ? null
                : {
                      kind: EditProblemKind.Refused,
                      text: t('edits.unsaved'),
                  };
        const orderProblem = () =>
            openText.current?.file === MANIFEST_FILE
                ? unsavedProblem(MANIFEST_FILE)
                : null;
        const undo = async (
            before: string,
            after: string,
            text: null | TextChange,
        ) => {
            const unsaved =
                orderProblem() ??
                (text === null ? null : unsavedProblem(text.file));
            if (unsaved !== null) {
                tell(unsaved);
                return;
            }
            const problem = await edit(
                () =>
                    api.structure(
                        {
                            op: StructureOp.Undo,
                            to: before,
                            ...(text !== null && { text }),
                        },
                        { expect: {}, manifestSha: after },
                    ),
                () => {
                    setChangedEntry(null);
                    toast.success(t('edits.undone'));
                },
            );
            if (problem !== null) tell(problem);
        };
        const saved =
            (guard: ManifestGuard, done: EditDone) => (answer: SavedEdit) => {
                const { file, manifestSha: after, text } = answer;
                const before = guard.manifestSha;
                const canUndo =
                    text !== null || (after !== before && file === null);
                const description =
                    done.place ??
                    (text === null ? undefined : t('edits.outlineFollows'));
                setChangedEntry(done.entry);
                toast.success(<MarkedText text={done.message} />, {
                    ...(description !== undefined && {
                        description: <MarkedText text={description} />,
                    }),
                    ...(canUndo && {
                        action: {
                            label: t('edits.undo'),
                            onClick: () => {
                                void undo(before, after, text);
                            },
                        },
                        duration: TIME_TO_UNDO_MS,
                    }),
                });
                if (file !== null && done.isOpened) router.push(editHref(file));
            };
        return {
            change: async (operation, guard, done) => {
                const isRetitled =
                    operation.op === StructureOp.Rename &&
                    operation.title !== undefined;
                const { file } = guard.expect;
                const unsaved =
                    orderProblem() ??
                    (isRetitled && file !== undefined
                        ? unsavedProblem(file)
                        : null);
                return (
                    unsaved ??
                    edit(
                        () => api.structure(operation, guard),
                        saved(guard, done),
                    )
                );
            },
            isBusy,
            isReady: manifestSha !== null && !isBusy,
            manifestSha,
            startBook: (book) =>
                edit(
                    () => api.startBook(book),
                    ({ file }) => {
                        toast.success(
                            <MarkedText
                                text={t('edits.added', {
                                    title: shownText(
                                        book.chapter,
                                        book.chapterTitles,
                                        locale,
                                    ).text,
                                })}
                            />,
                        );
                        if (file !== null) router.push(editHref(file));
                    },
                ),
            startWriting: async (ref, guard, title) =>
                orderProblem() ??
                edit(
                    () => api.startWriting(ref, guard, title),
                    saved(guard, {
                        entry: null,
                        isOpened: true,
                        message: t('edits.started'),
                    }),
                ),
            tell,
            unsavedProblem,
            waiting: t(hasFailed ? UPDATE_FAILED : REBUILD_FIRST),
        };
    }, [
        api,
        drafts,
        hasFailed,
        isBusy,
        locale,
        manifestSha,
        openText,
        router,
        runAlone,
        setChangedEntry,
        showFailure,
        snapshots,
        t,
        tChecks,
    ]);
}

function refused(
    outcome: Exclude<StructureOutcome, SavedEdit>,
    t: Translator<'checks'>,
): EditProblem {
    return {
        kind:
            outcome.kind === StructureOutcomeKind.Conflict
                ? EditProblemKind.Outdated
                : EditProblemKind.Refused,
        text: refusalText(outcome, t),
    };
}
