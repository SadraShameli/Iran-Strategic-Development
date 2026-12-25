'use client';

import { RefreshCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { type ViewerState, ViewerStatus } from '~/components/book/viewer/types';
import { Button } from '~/components/ui/button';

export function StalePdfNotice({
    onRetry,
    state,
}: Readonly<{
    onRetry: () => void;
    state: Pick<ViewerState, 'failure' | 'reloading' | 'status'>;
}>) {
    const t = useTranslations('book.viewer');
    if (
        state.failure === null ||
        state.reloading ||
        state.status !== ViewerStatus.Ready
    ) {
        return null;
    }
    return (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
            <div
                className="pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-sm"
                role="alert"
            >
                {t('notUpdated')}
                <Button onClick={onRetry} size="sm" variant="outline">
                    <RefreshCwIcon />
                    {t('retry')}
                </Button>
            </div>
        </div>
    );
}
