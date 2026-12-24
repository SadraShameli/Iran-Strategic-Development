'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { toast } from 'sonner';

import type {
    EntryRef,
    Expectation,
    StructureOperation,
} from '~/lib/book/editing/structureEdits';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

import {
    type StructureGuard,
    type StructureOutcome,
    StructureOutcomeKind,
} from '~/components/editor/BookApi';
import { useEditing } from '~/components/editor/EditingProvider';
import { useFailureToast } from '~/hooks/useFailureToast';
import { useSnapshot } from '~/hooks/useSnapshot';
import { editHref } from '~/lib/book/editing/editTargets';
import { refusalText } from '~/lib/i18n/findingText';
import { useRouter } from '~/lib/i18n/navigation';

export interface BookEdits {
    readonly change: (
        operation: StructureOperation,
        guard: EditGuard,
        done: string,
    ) => Promise<boolean>;
    readonly isBusy: boolean;
    readonly isReady: boolean;
    readonly manifestSha: null | string;
    readonly startWriting: (
        ref: EntryRef,
        guard: EditGuard,
        title?: string,
    ) => Promise<boolean>;
}

export interface EditGuard {
    readonly expectation: Expectation | null;
    readonly manifestSha: string;
}

type SavedEdit = Extract<
    StructureOutcome,
    { readonly kind: StructureOutcomeKind.Saved }
>;

export const REBUILD_FIRST =
    'edits.rebuildFirst' satisfies MessageKey<'editor'>;

export function useBookEdits(): BookEdits {
    const { api, isBusy, outdatedManifest, runAlone, setOutdatedManifest } =
        useEditing();
    const { snapshot } = useSnapshot();
    const router = useRouter();
    const t = useTranslations('editor');
    const tChecks = useTranslations('checks');
    const showFailure = useFailureToast();
    const shown = snapshot?.manifestSha ?? null;
    const manifestSha = shown === outdatedManifest ? null : shown;
    return useMemo(() => {
        const edit = (
            guard: EditGuard,
            run: () => Promise<StructureOutcome>,
            done: string,
        ) =>
            runAlone(async () => {
                try {
                    const outcome = told(
                        await run(),
                        done,
                        t('edits.reload'),
                        tChecks,
                    );
                    if (
                        outcome !== null &&
                        outcome.manifestSha !== guard.manifestSha
                    ) {
                        setOutdatedManifest(guard.manifestSha);
                    }
                    return outcome;
                } catch (error) {
                    showFailure(error);
                    return null;
                }
            });
        return {
            change: async (operation, guard, done) => {
                const outcome = await edit(
                    guard,
                    () => api.structure(operation, requestGuard(guard)),
                    done,
                );
                return outcome !== null;
            },
            isBusy,
            isReady: manifestSha !== null && !isBusy,
            manifestSha,
            startWriting: async (ref, guard, title) => {
                const outcome = await edit(
                    guard,
                    () => api.startWriting(ref, requestGuard(guard), title),
                    t('edits.started'),
                );
                if (outcome?.file) router.push(editHref(outcome.file));
                return outcome !== null;
            },
        };
    }, [
        api,
        isBusy,
        manifestSha,
        router,
        runAlone,
        setOutdatedManifest,
        showFailure,
        t,
        tChecks,
    ]);
}

function reloadPage(): void {
    globalThis.location.reload();
}

function requestGuard(guard: EditGuard): StructureGuard {
    return {
        ...(guard.expectation && { expect: guard.expectation }),
        manifestSha: guard.manifestSha,
    };
}

function told(
    outcome: StructureOutcome,
    done: string,
    reload: string,
    t: Translator<'checks'>,
): null | SavedEdit {
    switch (outcome.kind) {
        case StructureOutcomeKind.Conflict: {
            toast.error(refusalText(outcome, t), {
                action: { label: reload, onClick: reloadPage },
            });
            return null;
        }
        case StructureOutcomeKind.Refused: {
            toast.error(refusalText(outcome, t));
            return null;
        }
        case StructureOutcomeKind.Saved: {
            toast.success(done);
            return outcome;
        }
    }
}
