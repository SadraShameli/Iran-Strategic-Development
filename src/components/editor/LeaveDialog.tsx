'use client';

import { useTranslations } from 'next-intl';

import type { LeaveGuard } from '~/hooks/useLeaveGuard';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';

export interface LeaveDialogProps {
    readonly isKept: boolean;
    readonly leave: Pick<LeaveGuard, 'cancel' | 'confirm' | 'isAsking'>;
    readonly onClosed: () => void;
    readonly onLeave: () => void;
}

export function LeaveDialog({
    isKept,
    leave,
    onClosed,
    onLeave,
}: LeaveDialogProps) {
    const t = useTranslations('editor.leave');
    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isOpen) leave.cancel();
            }}
            open={leave.isAsking}
        >
            <AlertDialogContent
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    onClosed();
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('title')}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t(isKept ? 'description' : 'notKept')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t('stay')}</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={() => {
                            onLeave();
                            leave.confirm();
                        }}
                    >
                        {t('submit')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
