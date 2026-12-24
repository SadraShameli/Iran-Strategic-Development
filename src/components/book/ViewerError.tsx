'use client';

import { useTranslations } from 'next-intl';

import type { ViewerState } from '~/components/book/viewer/types';

import { useFormat } from '~/lib/i18n/useFormat';

export type ViewerErrorProps = Pick<ViewerState, 'error' | 'errorStatus'>;

export function ViewerError({ error, errorStatus }: ViewerErrorProps) {
    const t = useTranslations('book');
    const format = useFormat();
    return errorStatus === null ? (
        <span dir="ltr">{error}</span>
    ) : (
        t('viewer.httpError', { status: format.number(errorStatus) })
    );
}
