'use client';

import * as React from 'react';
import { cn } from 'cn';
import { XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import { DialogClose } from '~/components/ui/dialog';
import { ShortcutKeys } from '~/components/ui/kbd';
import { IconTooltip } from '~/components/ui/tooltip';

type KeyHint = { keys: readonly string[]; label: string };

function WindowClose({ className }: { className?: string }) {
    const t = useTranslations('common');
    return (
        <IconTooltip label={t('close')} shortcut="Escape">
            <DialogClose asChild>
                <Button
                    aria-label={t('close')}
                    className={cn(
                        'hidden max-md:inline-flex pointer-coarse:inline-flex',
                        className,
                    )}
                    data-slot="window-close"
                    size="icon"
                    variant="ghost"
                >
                    <XIcon />
                </Button>
            </DialogClose>
        </IconTooltip>
    );
}

function WindowKeys({ hints }: { hints: readonly KeyHint[] }) {
    return (
        <footer
            data-slot="window-keys"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground pointer-coarse:hidden"
        >
            {hints.map(({ keys, label }) => (
                <span key={label} className="flex items-center gap-1.5">
                    <ShortcutKeys keys={keys} />
                    {label}
                </span>
            ))}
        </footer>
    );
}

export { WindowClose, WindowKeys };
