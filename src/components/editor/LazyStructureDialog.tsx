'use client';

import { useTranslations } from 'next-intl';

import type { StructureDialogProps } from '~/components/editor/StructureDialog';

import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { useLazyPart } from '~/hooks/useLazyPart';
import { LazyPart, PartState } from '~/lib/request/LazyPart';
import { reloadPage } from '~/lib/request/reloadPage';

export const structureDialog = new LazyPart(async () => {
    const { StructureDialog } =
        await import('~/components/editor/StructureDialog');
    return StructureDialog;
});

export function LazyStructureDialog(props: StructureDialogProps) {
    const t = useTranslations('common');
    const dialog = useLazyPart(structureDialog);
    if (dialog.state === PartState.Ready) {
        const { part: Shown } = dialog;
        return <Shown {...props} />;
    }
    if (dialog.state === PartState.Loading) return null;
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) props.onClose();
            }}
            open
        >
            <DialogContent
                aria-describedby={undefined}
                onCloseAutoFocus={props.onCloseAutoFocus}
            >
                <DialogHeader>
                    <DialogTitle>{t('failure.notLoaded')}</DialogTitle>
                </DialogHeader>
                <DialogFooter>
                    <Button onClick={reloadPage}>{t('problem.retry')}</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
