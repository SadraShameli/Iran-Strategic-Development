'use client';

import { useTranslations } from 'next-intl';
import { useLayoutEffect, useState } from 'react';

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
import { hasUnkeptWork } from '~/hooks/unsavedWork';
import { useIsForOther } from '~/hooks/useIsForOther';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useTabTitle } from '~/hooks/useTabTitle';
import { reloadPage } from '~/lib/request/reloadPage';

export function OtherMemberCover({
    memberId,
}: Readonly<{ memberId: null | string }>) {
    return useIsForOther(memberId) ? <Cover /> : null;
}

function Cover() {
    const t = useTranslations('access.otherMember');
    const common = useTranslations('common');
    const { handlers } = useReturnFocus();
    const [isAsking, setIsAsking] = useState(false);
    useTabTitle(t('title'));

    useLayoutEffect(() => {
        const { dataset } = document.documentElement;
        dataset.covered = '';
        return () => {
            delete dataset.covered;
        };
    }, []);

    return (
        <AlertDialog open>
            <AlertDialogContent data-slot="cover" {...handlers}>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t(isAsking ? 'typed.title' : 'title')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {t(isAsking ? 'typed.description' : 'description')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {isAsking ? (
                    <AlertDialogFooter key="question">
                        <AlertDialogCancel
                            onClick={() => {
                                setIsAsking(false);
                            }}
                        >
                            {t('typed.keep')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={({ detail }) => {
                                if (detail < 2) reloadPage();
                            }}
                            variant="destructive"
                        >
                            {t('typed.submit')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                ) : (
                    <AlertDialogFooter key="message">
                        <AlertDialogCancel
                            onClick={() => {
                                if (hasUnkeptWork()) setIsAsking(true);
                                else reloadPage();
                            }}
                            variant="default"
                        >
                            {common('missingPart.reload')}
                        </AlertDialogCancel>
                    </AlertDialogFooter>
                )}
            </AlertDialogContent>
        </AlertDialog>
    );
}
