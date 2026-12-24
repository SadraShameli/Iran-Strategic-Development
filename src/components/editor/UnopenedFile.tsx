'use client';

import { FileQuestionIcon, HistoryIcon, RefreshCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { RequestFailure } from '~/components/editor/requestFailure';

import { FailureMessage } from '~/components/editor/FailureMessage';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { EDIT_PATH } from '~/lib/book/editing/editTargets';
import { Link } from '~/lib/i18n/navigation';

export function FailedFile({
    failure,
    hasDraft,
    onRetry,
}: Readonly<{
    failure: null | RequestFailure;
    hasDraft: boolean;
    onRetry: () => void;
}>) {
    const t = useTranslations('editor');
    return (
        <Empty className="m-6 border border-dashed">
            <EmptyHeader>
                <EmptyTitle>{t('file.failed')}</EmptyTitle>
                <EmptyDescription>
                    {failure ? <FailureMessage failure={failure} /> : null}
                </EmptyDescription>
                {hasDraft ? (
                    <EmptyDescription>{t('file.hasDraft')}</EmptyDescription>
                ) : null}
            </EmptyHeader>
            <EmptyContent>
                <Button onClick={onRetry} variant="outline">
                    <RefreshCwIcon />
                    {t('file.retry')}
                </Button>
            </EmptyContent>
        </Empty>
    );
}

export function MissingFile({
    file,
    onHistory,
}: Readonly<{ file: string; onHistory: () => void }>) {
    const t = useTranslations('editor');
    return (
        <Empty className="m-6 border border-dashed">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <FileQuestionIcon />
                </EmptyMedia>
                <EmptyTitle>{t('file.missing')}</EmptyTitle>
                <EmptyDescription className="font-mono text-xs">
                    <bdi dir="ltr">{file}</bdi>
                </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center">
                <Button onClick={onHistory} variant="outline">
                    <HistoryIcon />
                    {t('toolbar.history')}
                </Button>
                <Button asChild variant="outline">
                    <Link href={EDIT_PATH}>{t('file.chooseAnother')}</Link>
                </Button>
            </EmptyContent>
        </Empty>
    );
}
