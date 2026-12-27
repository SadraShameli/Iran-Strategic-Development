'use client';

import { useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { Spinner } from '~/components/ui/spinner';
import { retryPart } from '~/hooks/retryPart';
import { type LazyPart, PartState } from '~/lib/request/LazyPart';

export function WaitingWindow<T>({
    hasFailed,
    onClose,
    onCloseAutoFocus,
    part,
}: Readonly<{
    hasFailed: boolean;
    onClose: () => void;
    onCloseAutoFocus: (event: Event) => void;
    part: LazyPart<T>;
}>) {
    const t = useTranslations('common');
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
            open
        >
            <DialogContent
                aria-busy={!hasFailed}
                aria-describedby={undefined}
                onCloseAutoFocus={(event) => {
                    const { state } = part.getCurrent();
                    if (state === PartState.Ready) event.preventDefault();
                    else onCloseAutoFocus(event);
                }}
            >
                <DialogHeader>
                    <DialogTitle>
                        {t(hasFailed ? 'failure.notLoaded' : 'loading')}
                    </DialogTitle>
                </DialogHeader>
                {hasFailed ? (
                    <DialogFooter>
                        <Button
                            onClick={() => {
                                void retryPart(part);
                            }}
                        >
                            {t('problem.retry')}
                        </Button>
                    </DialogFooter>
                ) : (
                    <Spinner className="mx-auto my-6" />
                )}
            </DialogContent>
        </Dialog>
    );
}
