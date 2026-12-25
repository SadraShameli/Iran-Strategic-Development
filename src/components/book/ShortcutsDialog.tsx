'use client';

import { useTranslations } from 'next-intl';

import { PINCH_KEY, SHORTCUT_GROUPS } from '~/components/book/viewer/shortcuts';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { Kbd, KbdGroup } from '~/components/ui/kbd';
import { Separator } from '~/components/ui/separator';
import { useIsApplePlatform } from '~/hooks/useIsApplePlatform';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { keyLabel } from '~/lib/i18n/keyPress';

export interface ShortcutsDialogProps {
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
}

export function ShortcutsDialog({
    isOpen,
    onOpenChange,
}: ShortcutsDialogProps) {
    const { handlers } = useReturnFocus();
    const isApple = useIsApplePlatform();
    const t = useTranslations('book');
    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <DialogContent className="sm:max-w-2xl" {...handlers}>
                <DialogHeader>
                    <DialogTitle>{t('shortcuts.title')}</DialogTitle>
                    <DialogDescription>
                        {t('shortcuts.description')}
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {SHORTCUT_GROUPS.map((group) => (
                        <section
                            className="flex flex-col gap-2"
                            key={group.title}
                        >
                            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase rtl:tracking-normal">
                                {t(group.title)}
                            </h3>
                            <Separator />
                            <ul className="flex flex-col gap-1.5">
                                {group.shortcuts.map((shortcut) => (
                                    <li
                                        className="flex items-center justify-between gap-4 text-sm"
                                        key={shortcut.label}
                                    >
                                        {t(shortcut.label)}
                                        <KbdGroup className="pointer-coarse:inline-flex">
                                            {shortcut.keys.map((key) => (
                                                <Kbd key={key}>
                                                    {key === PINCH_KEY
                                                        ? t('shortcuts.pinch')
                                                        : keyLabel(
                                                              key,
                                                              isApple,
                                                          )}
                                                </Kbd>
                                            ))}
                                        </KbdGroup>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}
