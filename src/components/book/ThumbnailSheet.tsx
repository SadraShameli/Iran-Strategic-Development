'use client';

import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '~/components/ui/sheet';
import { useReturnFocus } from '~/hooks/useReturnFocus';

const CURRENT_PAGE = '[aria-current="page"]';

export interface ThumbnailSheetProps {
    readonly children: ReactNode;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
}

export function ThumbnailSheet({
    children,
    isOpen,
    onOpenChange,
}: ThumbnailSheetProps) {
    const t = useTranslations('book.thumbnails');
    const { remember, restore } = useReturnFocus();
    return (
        <Sheet onOpenChange={onOpenChange} open={isOpen}>
            <SheetContent
                className="gap-0"
                onCloseAutoFocus={restore}
                onOpenAutoFocus={(event) => {
                    remember();
                    focusCurrentPage(event);
                }}
                side="left"
            >
                <SheetHeader className="border-b">
                    <SheetTitle>{t('label')}</SheetTitle>
                    <SheetDescription className="sr-only">
                        {t('hint')}
                    </SheetDescription>
                </SheetHeader>
                {children}
            </SheetContent>
        </Sheet>
    );
}

function focusCurrentPage(event: Event): void {
    const current =
        event.target instanceof Element
            ? event.target.querySelector(CURRENT_PAGE)
            : null;
    if (!(current instanceof HTMLElement)) return;
    event.preventDefault();
    current.focus({ preventScroll: true });
}
