'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import type { StructureDialogProps } from '~/components/editor/StructureDialog';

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
import { useLazyPart } from '~/hooks/useLazyPart';
import { LazyPart, PartState } from '~/lib/request/LazyPart';

export const structureDialog = new LazyPart(async () => {
    const { StructureDialog } =
        await import('~/components/editor/StructureDialog');
    return StructureDialog;
});

export function LazyStructureDialog(props: StructureDialogProps) {
    const t = useTranslations('common');
    const dialog = useLazyPart(structureDialog);
    const isClosing = useRef(false);
    if (dialog.state === PartState.Ready) {
        const { part: Shown } = dialog;
        return <Shown {...props} />;
    }
    const hasFailed = dialog.state === PartState.Failed;
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (isOpen) return;
                isClosing.current = true;
                props.onClose();
            }}
            open
        >
            <DialogContent
                aria-busy={!hasFailed}
                aria-describedby={undefined}
                onCloseAutoFocus={(event) => {
                    if (isClosing.current) props.onCloseAutoFocus(event);
                    else event.preventDefault();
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
                                void retryPart(structureDialog);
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
