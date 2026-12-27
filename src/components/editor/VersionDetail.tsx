'use client';

import { ArrowLeftIcon, RotateCcwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';

import { type FileVersion, SaveOutcomeKind } from '~/components/editor/BookApi';
import { DiffView } from '~/components/editor/DiffView';
import { useEditing } from '~/components/editor/EditingProvider';
import {
    CurrentBadge,
    focusNow,
    hasText,
    useByline,
    VERSION_LABELS,
} from '~/components/editor/fileVersion';
import { FailedLoad } from '~/components/failure/FailedLoad';
import { FailureMessage } from '~/components/failure/FailureMessage';
import { OpeningShape } from '~/components/moving/LongWait';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import { toast } from '~/components/ui/toast';
import { LoadState, useLoaded } from '~/hooks/useLoaded';
import { useNow } from '~/hooks/useNow';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { useFormat } from '~/lib/i18n/useFormat';
import { failureOf, type RequestFailure } from '~/lib/request/requestFailure';

export interface NewerText {
    readonly baseSha: null | string;
    readonly sha256: null | string;
}

export function VersionDetail({
    expectedSha,
    file,
    isCurrent,
    isDirty,
    newer,
    onBack,
    onNewer,
    onRestored,
    previous,
    version,
}: Readonly<{
    expectedSha: null | string;
    file: string;
    isCurrent: boolean;
    isDirty: boolean;
    newer: NewerText | null;
    onBack: () => void;
    onNewer: (sha256: null | string) => void;
    onRestored: () => void;
    previous: FileVersion | null;
    version: FileVersion;
}>) {
    const { api } = useEditing();
    const format = useFormat();
    const t = useTranslations('editor.history');
    const now = useNow([]);
    const byline = useByline(now);
    const date = format.dateTime(version.date, now);
    const compared = isCurrent ? previous : version;
    const from = compared && hasText(compared) ? compared.revision : null;
    const loadTexts = useCallback(
        () => (from === null ? Promise.resolve(null) : api.diff(file, from)),
        [api, file, from],
    );
    const texts = useLoaded(loadTexts);
    const [failure, setFailure] = useState<null | RequestFailure>(null);
    const shown = texts.state === LoadState.Ready ? texts.value : null;
    const isSame = shown !== null && shown.before === shown.after;

    const isAnswered = async (): Promise<boolean> => {
        setFailure(null);
        try {
            const outcome = await api.restore(
                file,
                version.revision,
                expectedSha,
            );
            if (outcome.kind === SaveOutcomeKind.Conflict) {
                onNewer(outcome.current?.sha256 ?? null);
                texts.reload();
                return true;
            }
            toast.success(t('restored', { date }));
            onRestored();
            return true;
        } catch (error) {
            setFailure(failureOf(error));
            return false;
        }
    };

    const note = isCurrent
        ? t(from === null ? 'onlyVersion' : 'isCurrent')
        : hasText(version)
          ? isSame
              ? t('isSame')
              : isDirty
                ? t('saveFirst')
                : newer === null
                  ? null
                  : t(newer.sha256 === null ? 'gone' : 'changed')
          : t('isRemoved');

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button onClick={onBack} ref={focusNow} variant="ghost">
                    <ArrowLeftIcon className="rtl:rotate-180" />
                    {t('all')}
                </Button>
                {isCurrent || isSame || !hasText(version) ? null : (
                    <RestoreButton
                        date={date}
                        failure={failure}
                        isAnswered={isAnswered}
                        isDisabled={isDirty || shown === null}
                    />
                )}
            </div>
            <div className="flex flex-col gap-1 text-sm">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                    {t(VERSION_LABELS[version.kind])}
                    {isCurrent ? <CurrentBadge /> : null}
                </span>
                <span className="text-muted-foreground">{byline(version)}</span>
            </div>
            {note === null ? null : (
                <p className="text-sm text-muted-foreground" role="status">
                    {note}
                </p>
            )}
            {texts.state === LoadState.Loading ? (
                <OpeningShape>
                    <Skeleton className="h-40 w-full" />
                </OpeningShape>
            ) : null}
            {texts.state === LoadState.Failed ? (
                <FailedLoad failure={texts.failure} onRetry={texts.reload} />
            ) : null}
            {shown === null || isSame ? null : (
                <DiffView
                    after={shown.after ?? ''}
                    afterLabel={t('savedNow')}
                    before={shown.before ?? ''}
                    beforeLabel={t('versionOf', {
                        date: format.dateTime((compared ?? version).date, now),
                    })}
                    className="flex-1"
                    isBookOrder={file === MANIFEST_FILE}
                />
            )}
        </div>
    );
}

function RestoreButton({
    date,
    failure,
    isAnswered,
    isDisabled,
}: Readonly<{
    date: string;
    failure: null | RequestFailure;
    isAnswered: () => Promise<boolean>;
    isDisabled: boolean;
}>) {
    const t = useTranslations('editor.history');
    const [isAsking, setIsAsking] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);

    const restore = async () => {
        setIsRestoring(true);
        const isDone = await isAnswered();
        setIsRestoring(false);
        if (isDone) setIsAsking(false);
    };

    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isRestoring) setIsAsking(isOpen);
            }}
            open={isAsking}
        >
            <AlertDialogTrigger asChild>
                <Button disabled={isDisabled} variant="outline">
                    <RotateCcwIcon />
                    {t('restore')}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('confirm.title')}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t('confirm.description', { date })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {failure === null || isRestoring ? null : (
                    <p className="text-sm text-destructive" role="alert">
                        <FailureMessage failure={failure} />
                    </p>
                )}
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isRestoring}>
                        {t('cancel')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        disabled={isRestoring}
                        onClick={(event) => {
                            event.preventDefault();
                            void restore();
                        }}
                    >
                        {isRestoring ? <Spinner /> : null}
                        {t('confirm.submit')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
