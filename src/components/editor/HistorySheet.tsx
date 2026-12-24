'use client';

import { ArrowLeftIcon, FileClockIcon, RotateCcwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import type { MessageKey, Translator } from '~/lib/i18n/Translator';

import {
    type FileVersion,
    SaveOutcomeKind,
    VersionKind,
} from '~/components/editor/BookApi';
import { DiffView } from '~/components/editor/DiffView';
import { useEditing } from '~/components/editor/EditingProvider';
import { FailureMessage } from '~/components/editor/FailureMessage';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from '~/components/ui/item';
import { ScrollArea } from '~/components/ui/scroll-area';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '~/components/ui/sheet';
import { Skeleton } from '~/components/ui/skeleton';
import { useFailureToast } from '~/hooks/useFailureToast';
import { type Loaded, LoadState, useLoaded } from '~/hooks/useLoaded';
import { useFormat } from '~/lib/i18n/useFormat';

const VERSION_LABELS = {
    [VersionKind.Created]: 'kinds.created',
    [VersionKind.Imported]: 'kinds.imported',
    [VersionKind.Removed]: 'kinds.removed',
    [VersionKind.Restored]: 'kinds.restored',
    [VersionKind.Saved]: 'kinds.saved',
} as const satisfies Record<VersionKind, MessageKey<'editor.history'>>;

const LOCAL_AUTHOR = 'local';

export interface HistorySheetProps {
    readonly baseSha: null | string;
    readonly file: string;
    readonly isDirty: boolean;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly onRestored: () => void;
}

export function HistorySheet({
    baseSha,
    file,
    isDirty,
    isOpen,
    onOpenChange,
    onRestored,
}: HistorySheetProps) {
    const { api } = useEditing();
    const t = useTranslations('editor');
    const [selected, setSelected] = useState<FileVersion | null>(null);
    const loadVersions = useCallback(() => api.history(file), [api, file]);
    const versions = useLoaded(isOpen ? loadVersions : null);

    const changeOpen = (isNowOpen: boolean) => {
        if (!isNowOpen) setSelected(null);
        onOpenChange(isNowOpen);
    };

    return (
        <Sheet onOpenChange={changeOpen} open={isOpen}>
            <SheetContent className="flex w-full flex-col gap-0 sm:max-w-3xl">
                <SheetHeader className="border-b">
                    <SheetTitle>{t('history.title')}</SheetTitle>
                    <SheetDescription className="truncate font-mono text-xs">
                        <bdi dir="ltr">{file}</bdi>
                    </SheetDescription>
                </SheetHeader>
                {selected ? (
                    <VersionDetail
                        baseSha={baseSha}
                        file={file}
                        isDirty={isDirty}
                        onBack={() => {
                            setSelected(null);
                        }}
                        onRestored={() => {
                            changeOpen(false);
                            onRestored();
                        }}
                        version={selected}
                    />
                ) : (
                    <VersionList onSelect={setSelected} versions={versions} />
                )}
            </SheetContent>
        </Sheet>
    );
}

function authorOf(
    { author, kind }: FileVersion,
    t: Translator<'editor.history'>,
): string {
    if (kind === VersionKind.Imported) return t('authors.import');
    return author === LOCAL_AUTHOR ? t('authors.local') : author;
}

function VersionDetail({
    baseSha,
    file,
    isDirty,
    onBack,
    onRestored,
    version,
}: Readonly<{
    baseSha: null | string;
    file: string;
    isDirty: boolean;
    onBack: () => void;
    onRestored: () => void;
    version: FileVersion;
}>) {
    const { api } = useEditing();
    const format = useFormat();
    const t = useTranslations('editor');
    const history = useTranslations('editor.history');
    const date = format.dateTime(version.date);
    const loadTexts = useCallback(
        () => api.diff(file, version.revision),
        [api, file, version.revision],
    );
    const texts = useLoaded(loadTexts);
    const showFailure = useFailureToast();
    const [isRestoring, setIsRestoring] = useState(false);

    const restore = async () => {
        setIsRestoring(true);
        try {
            const outcome = await api.restore(file, version.revision, baseSha);
            if (outcome.kind === SaveOutcomeKind.Conflict) {
                toast.error(t('history.changed'));
                return;
            }
            toast.success(t('history.restored', { date }));
            onRestored();
        } catch (error) {
            showFailure(error);
        } finally {
            setIsRestoring(false);
        }
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={onBack} size="sm" variant="ghost">
                    <ArrowLeftIcon className="rtl:rotate-180" />
                    {t('history.all')}
                </Button>
                <span className="min-w-0 flex-1 truncate text-sm">
                    {t('history.byline', {
                        author: authorOf(version, history),
                        date,
                    })}
                </span>
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button
                            disabled={
                                isDirty ||
                                isRestoring ||
                                version.kind === VersionKind.Removed
                            }
                            size="sm"
                            variant="outline"
                        >
                            <RotateCcwIcon />
                            {t('history.restore')}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t('history.confirm.title')}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('history.confirm.description', { date })}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>
                                {t('history.cancel')}
                            </AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() => {
                                    void restore();
                                }}
                            >
                                {t('history.confirm.submit')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
            {isDirty ? (
                <p className="text-sm text-muted-foreground">
                    {t('history.saveFirst')}
                </p>
            ) : null}
            {texts.state === LoadState.Loading ? (
                <Skeleton className="h-40 w-full" />
            ) : null}
            {texts.state === LoadState.Failed ? (
                <p className="text-sm text-destructive">
                    <FailureMessage failure={texts.failure} />
                </p>
            ) : null}
            {texts.state === LoadState.Ready ? (
                <DiffView
                    after={texts.value.after ?? ''}
                    afterLabel={t('history.savedNow')}
                    before={texts.value.before ?? ''}
                    beforeLabel={date}
                    className="flex-1"
                />
            ) : null}
        </div>
    );
}

function VersionList({
    onSelect,
    versions,
}: Readonly<{
    onSelect: (version: FileVersion) => void;
    versions: Loaded<FileVersion[]>;
}>) {
    const format = useFormat();
    const t = useTranslations('editor.history');
    if (versions.state === LoadState.Loading) {
        return (
            <div className="flex flex-col gap-2 p-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
            </div>
        );
    }
    if (versions.state === LoadState.Failed) {
        return (
            <p className="p-4 text-sm text-destructive">
                <FailureMessage failure={versions.failure} />
            </p>
        );
    }
    if (versions.value.length === 0) {
        return (
            <Empty>
                <EmptyHeader>
                    <EmptyTitle>{t('empty.title')}</EmptyTitle>
                    <EmptyDescription>
                        {t('empty.description')}
                    </EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }
    return (
        <ScrollArea className="min-h-0 flex-1">
            <ol aria-label={t('list')} className="flex flex-col gap-1 p-1">
                {versions.value.map((version) => (
                    <li key={version.revision}>
                        <Item asChild size="sm">
                            <button
                                className="w-full text-start"
                                onClick={() => {
                                    onSelect(version);
                                }}
                                type="button"
                            >
                                <ItemMedia variant="icon">
                                    <FileClockIcon />
                                </ItemMedia>
                                <ItemContent className="min-w-0">
                                    <ItemTitle className="w-full">
                                        <bdi className="min-w-0 truncate">
                                            {t(VERSION_LABELS[version.kind])}
                                        </bdi>
                                    </ItemTitle>
                                    <ItemDescription className="text-xs">
                                        {t('byline', {
                                            author: authorOf(version, t),
                                            date: format.dateTime(version.date),
                                        })}
                                    </ItemDescription>
                                </ItemContent>
                            </button>
                        </Item>
                    </li>
                ))}
            </ol>
        </ScrollArea>
    );
}
