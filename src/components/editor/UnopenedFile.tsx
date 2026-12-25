'use client';

import { FileQuestionIcon, HistoryIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { RequestFailure } from '~/lib/request/requestFailure';

import { FailedLoad } from '~/components/failure/FailedLoad';
import { StateMessage } from '~/components/state/StateMessage';
import { Button } from '~/components/ui/button';
import { EmptyDescription } from '~/components/ui/empty';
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
    const t = useTranslations('editor.file');
    return (
        <FailedLoad
            action={<ChooseAnother />}
            failure={failure}
            onRetry={onRetry}
            title={t('failed')}
        >
            <EmptyDescription>{t('untouched')}</EmptyDescription>
            {hasDraft ? (
                <EmptyDescription>{t('hasDraft')}</EmptyDescription>
            ) : null}
        </FailedLoad>
    );
}

export function MissingFile({
    onHistory,
}: Readonly<{ onHistory?: () => void }>) {
    const t = useTranslations('editor');
    return (
        <StateMessage
            action={
                <>
                    {onHistory === undefined ? null : (
                        <Button onClick={onHistory} variant="outline">
                            <HistoryIcon />
                            {t('toolbar.history')}
                        </Button>
                    )}
                    <ChooseAnother />
                </>
            }
            icon={<FileQuestionIcon />}
            title={t('file.missing')}
        />
    );
}

function ChooseAnother() {
    const t = useTranslations('editor.file');
    return (
        <Button asChild variant="outline">
            <Link href={EDIT_PATH}>{t('chooseAnother')}</Link>
        </Button>
    );
}
