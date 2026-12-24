'use client';

import { CircleAlertIcon, CircleCheckIcon, CircleDotIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SaveState } from '~/components/editor/EditorSession';
import { Spinner } from '~/components/ui/spinner';
import { useFormat } from '~/lib/i18n/useFormat';

export interface EditorStatusBarProps {
    readonly column: number;
    readonly isDirty: boolean;
    readonly isKept: boolean;
    readonly line: number;
    readonly save: SaveState;
    readonly words: null | number;
}

export function EditorStatusBar({
    column,
    isDirty,
    isKept,
    line,
    save,
    words,
}: EditorStatusBarProps) {
    const format = useFormat();
    const t = useTranslations('editor.status');
    return (
        <div className="@container shrink-0 border-t bg-muted/30 text-xs text-muted-foreground">
            <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 px-3 py-1.5">
                <span
                    aria-live="polite"
                    className="flex min-w-0 items-center gap-1.5 [&_svg]:shrink-0"
                    data-slot="save-state"
                >
                    <SaveStatus isDirty={isDirty} isKept={isKept} save={save} />
                </span>
                <span className="ms-auto hidden whitespace-nowrap tabular-nums @xs:inline">
                    {t('position', {
                        column: format.count(column),
                        line: format.count(line),
                    })}
                </span>
                <span
                    className="ms-auto whitespace-nowrap tabular-nums @xs:ms-0"
                    data-slot="word-count"
                >
                    {words === null
                        ? null
                        : t('words', {
                              count: words,
                              words: format.count(words),
                          })}
                </span>
            </div>
        </div>
    );
}

function SaveStatus({
    isDirty,
    isKept,
    save,
}: Readonly<{ isDirty: boolean; isKept: boolean; save: SaveState }>) {
    const t = useTranslations('editor.status');
    if (save === SaveState.Saving) {
        return (
            <>
                <Spinner className="size-3" />
                {t('saving')}
            </>
        );
    }
    if (save === SaveState.Failed) {
        return (
            <>
                <CircleAlertIcon className="size-3.5 text-destructive" />
                {t('failed')}
            </>
        );
    }
    if (isDirty) {
        return (
            <>
                <CircleDotIcon className="size-3.5 text-warning" />
                {t(isKept ? 'unsaved' : 'unkept')}
            </>
        );
    }
    return (
        <>
            <CircleCheckIcon className="size-3.5 text-success" />
            {t(save === SaveState.Saved ? 'saved' : 'unchanged')}
        </>
    );
}
