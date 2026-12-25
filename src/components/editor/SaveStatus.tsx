'use client';

import { CircleAlertIcon, CircleCheckIcon, CircleDotIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SaveState } from '~/components/editor/EditorSession';
import { Spinner } from '~/components/ui/spinner';

export interface SaveStatusProps {
    readonly isDirty: boolean;
    readonly save: SaveState;
}

export function SaveStatus({ isDirty, save }: SaveStatusProps) {
    return (
        <span
            aria-live="polite"
            className="flex max-w-24 min-w-0 items-center gap-1.5 text-xs/4 font-medium text-balance text-foreground @md:max-w-none @md:text-sm @md:whitespace-nowrap [&_svg]:size-4 [&_svg]:shrink-0"
            data-slot="save-state"
        >
            <Status isDirty={isDirty} save={save} />
        </span>
    );
}

function Status({ isDirty, save }: SaveStatusProps) {
    const t = useTranslations('editor.status');
    if (save === SaveState.Saving) {
        return (
            <>
                <Spinner />
                {t('saving')}
            </>
        );
    }
    if (save === SaveState.Failed) {
        return (
            <span className="contents text-destructive">
                <CircleAlertIcon />
                {t('failed')}
            </span>
        );
    }
    if (isDirty) {
        return (
            <>
                <CircleDotIcon className="text-warning" />
                {t('unsaved')}
            </>
        );
    }
    if (save === SaveState.Saved) {
        return (
            <>
                <CircleCheckIcon className="text-success" />
                {t('saved')}
            </>
        );
    }
    return (
        <span className="font-normal text-muted-foreground">
            {t('unchanged')}
        </span>
    );
}
