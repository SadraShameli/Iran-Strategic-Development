'use client';

import { HistoryIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { EditorDraft } from '~/components/editor/EditorDrafts';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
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
import { useNow } from '~/hooks/useNow';
import { useFormat } from '~/lib/i18n/useFormat';

export interface DraftAlertProps {
    readonly draft: EditorDraft;
    readonly isFileMissing: boolean;
    readonly isMine: boolean;
    readonly isStale: boolean;
    readonly onDiscard: () => void;
    readonly onLeave: () => void;
    readonly onRestore: () => void;
    readonly others: number;
}

export function DraftAlert({
    draft,
    isFileMissing,
    isMine,
    isStale,
    onDiscard,
    onLeave,
    onRestore,
    others,
}: DraftAlertProps) {
    const now = useNow([draft.savedAt]);
    const format = useFormat();
    const t = useTranslations('editor');
    return (
        <Alert
            className="rounded-none border-x-0 border-t-0"
            variant={isStale ? 'destructive' : 'default'}
        >
            <HistoryIcon />
            <AlertTitle>
                {t(isMine ? 'draft.title' : 'draft.unsignedTitle')}
            </AlertTitle>
            <AlertDescription className="flex flex-col gap-2 pb-1">
                <span className="flex max-w-prose flex-col gap-1">
                    <span>
                        {t(
                            isFileMissing
                                ? 'draft.missing'
                                : 'draft.description',
                            {
                                when: format.relativeTime(draft.savedAt, now),
                            },
                        )}
                    </span>
                    {isMine ? null : (
                        <span className="font-medium">
                            {t('draft.unsigned')}
                        </span>
                    )}
                    {isStale ? (
                        <span className="font-medium">{t('draft.stale')}</span>
                    ) : null}
                    {others > 0 ? (
                        <span>
                            {t('draft.others', {
                                count: others,
                                drafts: format.count(others),
                            })}
                        </span>
                    ) : null}
                </span>
                <span className="flex flex-wrap gap-2">
                    <Button onClick={onRestore} size="sm">
                        {t('draft.restore')}
                    </Button>
                    {isMine ? null : (
                        <Button onClick={onLeave} size="sm" variant="outline">
                            {t('draft.leave')}
                        </Button>
                    )}
                    <DiscardButton onDiscard={onDiscard} />
                </span>
            </AlertDescription>
        </Alert>
    );
}

function DiscardButton({ onDiscard }: Pick<DraftAlertProps, 'onDiscard'>) {
    const t = useTranslations('editor.draft');
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline">
                    {t('discard')}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t('discardQuestion.title')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {t('discardQuestion.description')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>
                        {t('discardQuestion.keep')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        onClick={onDiscard}
                        variant="destructive"
                    >
                        {t('discardQuestion.submit')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
