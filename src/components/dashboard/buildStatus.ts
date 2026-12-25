import type { SnapshotState } from '~/components/snapshot/SnapshotClient';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { Severity } from '~/lib/book/checks/Check';
import { hasNoBook } from '~/lib/book/newBook';
import { BuildState, type Diagnostic } from '~/lib/book/snapshot';

export enum BuildTone {
    Empty = 'empty',
    Failed = 'failed',
    Idle = 'idle',
    Offline = 'offline',
    Ok = 'ok',
    SignedOut = 'signed-out',
    Updating = 'updating',
}

export interface BuildDescription {
    readonly detail: string;
    readonly label: string;
    readonly tone: BuildTone;
}

const COUNTED = {
    'false-false': null,
    'false-true': 'buildStatus.failedWarnings',
    'true-false': 'buildStatus.failedErrors',
    'true-true': 'buildStatus.failedBoth',
} as const;

export function describeBuild(
    {
        isBuilding,
        snapshot,
        status,
    }: Pick<SnapshotState, 'isBuilding' | 'snapshot' | 'status'>,
    now: number,
    t: Translator<'dashboard'>,
    format: LocaleFormat,
): BuildDescription {
    if (status === SnapshotStatus.Loading) {
        return {
            detail: t('buildStatus.connectingDetail'),
            label: t('buildStatus.connecting'),
            tone: BuildTone.Idle,
        };
    }
    if (status === SnapshotStatus.SignedOut) {
        return {
            detail: t('buildStatus.signedOutDetail'),
            label: t('buildStatus.signedOut'),
            tone: BuildTone.SignedOut,
        };
    }
    if (status === SnapshotStatus.Unreachable) {
        return {
            detail: t(
                snapshot
                    ? 'buildStatus.offlineDetail'
                    : 'buildStatus.offlineFirstDetail',
            ),
            label: t('buildStatus.offline'),
            tone: BuildTone.Offline,
        };
    }
    if (!snapshot) {
        return {
            detail: t('buildStatus.missingDetail'),
            label: t('buildStatus.missing'),
            tone: BuildTone.Idle,
        };
    }
    const hasVersion = snapshot.version !== null;
    if (isBuilding) {
        return {
            detail: t(
                hasVersion
                    ? 'buildStatus.updatingDetail'
                    : 'buildStatus.updatingFirstDetail',
            ),
            label: t('buildStatus.updating'),
            tone: BuildTone.Updating,
        };
    }
    if (hasNoBook(snapshot)) {
        return {
            detail: t('buildStatus.noBookDetail'),
            label: t('buildStatus.noBook'),
            tone: BuildTone.Empty,
        };
    }
    const { build } = snapshot;
    if (build.state === BuildState.Failed) {
        const { errors, warnings } = countDiagnostics(build.diagnostics);
        const counts = {
            errorCount: errors,
            errors: format.count(errors),
            warningCount: warnings,
            warnings: format.count(warnings),
        };
        const kept = t(
            hasVersion ? 'buildStatus.failedKept' : 'buildStatus.failedFirst',
        );
        const found = COUNTED[`${errors > 0}-${warnings > 0}`];
        return {
            detail: found === null ? kept : `${t(found, counts)} ${kept}`,
            label: t('buildStatus.failed'),
            tone: BuildTone.Failed,
        };
    }
    return {
        detail: t('buildStatus.builtDetail', {
            pageCount: snapshot.book.pageCount,
            pages: format.count(snapshot.book.pageCount),
        }),
        label: t('buildStatus.built', {
            time: format.relativeTime(build.finishedAt, now),
        }),
        tone: BuildTone.Ok,
    };
}

function countDiagnostics(diagnostics: readonly Diagnostic[]): {
    errors: number;
    warnings: number;
} {
    return {
        errors: diagnostics.filter(
            ({ severity }) => severity === Severity.Error,
        ).length,
        warnings: diagnostics.filter(
            ({ severity }) => severity === Severity.Warning,
        ).length,
    };
}
