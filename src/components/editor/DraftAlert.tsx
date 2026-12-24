'use client';

import { HistoryIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { EditorDraft } from '~/components/editor/EditorDrafts';

import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { useNow } from '~/hooks/useNow';
import { useFormat } from '~/lib/i18n/useFormat';

const MINUTE_MS = 60_000;

export interface DraftAlertProps {
    readonly draft: EditorDraft;
    readonly isFileMissing: boolean;
    readonly isStale: boolean;
    readonly onDiscard: () => void;
    readonly onRestore: () => void;
    readonly others: number;
}

export function DraftAlert({
    draft,
    isFileMissing,
    isStale,
    onDiscard,
    onRestore,
    others,
}: DraftAlertProps) {
    const now = useNow(MINUTE_MS);
    const format = useFormat();
    const t = useTranslations('editor');
    return (
        <Alert
            className="rounded-none border-x-0 border-t-0"
            variant={isStale ? 'destructive' : 'default'}
        >
            <HistoryIcon />
            <AlertTitle>{t('draft.title')}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="flex flex-col gap-1">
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
                <span className="flex gap-2">
                    <Button onClick={onRestore} size="sm">
                        {t('draft.restore')}
                    </Button>
                    <Button onClick={onDiscard} size="sm" variant="outline">
                        {t('draft.discard')}
                    </Button>
                </span>
            </AlertDescription>
        </Alert>
    );
}
