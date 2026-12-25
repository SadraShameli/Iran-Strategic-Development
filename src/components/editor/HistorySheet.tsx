'use client';

import { FileClockIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useCallback, useState } from 'react';

import type { FileVersion, HistoryPage } from '~/components/editor/BookApi';

import { Persian } from '~/components/book/Persian';
import { changeText } from '~/components/editor/changeText';
import { useEditing } from '~/components/editor/EditingProvider';
import {
    CurrentBadge,
    focusNow,
    hasText,
    useByline,
    VERSION_LABELS,
} from '~/components/editor/fileVersion';
import {
    type NewerText,
    VersionDetail,
} from '~/components/editor/VersionDetail';
import { FailedLoad } from '~/components/failure/FailedLoad';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    ItemButton,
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
import { Spinner } from '~/components/ui/spinner';
import { useFailureToast } from '~/hooks/useFailureToast';
import { LoadState, type Reloadable, useLoaded } from '~/hooks/useLoaded';
import { EVERY_MINUTE, useNow } from '~/hooks/useNow';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { fileName } from '~/lib/book/openName';
import { useFormat } from '~/lib/i18n/useFormat';

export interface HistorySheetProps {
    readonly baseSha: null | string;
    readonly file: string;
    readonly isDirty: boolean;
    readonly isOpen: boolean;
    readonly onCloseAutoFocus?: (event: Event) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly onRestored: () => void;
}

interface OlderVersions {
    readonly first: HistoryPage;
    readonly hasOlder: boolean;
    readonly versions: readonly FileVersion[];
}

export function HistorySheet({
    baseSha,
    file,
    isDirty,
    isOpen,
    onCloseAutoFocus,
    onOpenChange,
    onRestored,
}: HistorySheetProps) {
    const { api, openedTitle } = useEditing();
    const t = useTranslations('editor');
    const { snapshot } = useSnapshot();
    const name = fileName(snapshot, file, t('picker.manifest'), openedTitle);
    const showFailure = useFailureToast();
    const { remember, restore } = useReturnFocus();
    const [selected, setSelected] = useState<FileVersion | null>(null);
    const [lastOpened, setLastOpened] = useState<null | string>(null);
    const [older, setOlder] = useState<null | OlderVersions>(null);
    const [isLoadingOlder, setIsLoadingOlder] = useState(false);
    const [newer, setNewer] = useState<NewerText | null>(null);
    const loadVersions = useCallback(() => api.history(file), [api, file]);
    const page = useLoaded(isOpen ? loadVersions : null);
    const first = page.state === LoadState.Ready ? page.value : null;
    const added = first !== null && older?.first === first ? older : null;
    const versions = first
        ? [...first.versions, ...(added?.versions ?? [])]
        : [];
    const hasOlder = (added ?? first)?.hasOlder ?? false;
    const index = versions.findIndex(
        ({ revision }) => revision === selected?.revision,
    );

    const changeOpen = (isNowOpen: boolean) => {
        if (!isNowOpen) {
            setSelected(null);
            setLastOpened(null);
            setNewer(null);
        }
        onOpenChange(isNowOpen);
    };

    const loadOlder = async () => {
        if (first === null) return;
        setIsLoadingOlder(true);
        try {
            const next = await api.history(file, versions.at(-1)?.revision);
            setOlder({
                first,
                hasOlder: next.hasOlder,
                versions: [...(added?.versions ?? []), ...next.versions],
            });
        } catch (error) {
            showFailure(error);
        } finally {
            setIsLoadingOlder(false);
        }
    };

    return (
        <Sheet onOpenChange={changeOpen} open={isOpen}>
            <SheetContent
                className="flex w-full flex-col gap-0 sm:max-w-3xl"
                onCloseAutoFocus={(event) => {
                    onCloseAutoFocus?.(event);
                    if (!event.defaultPrevented) restore(event);
                }}
                onOpenAutoFocus={() => {
                    remember();
                }}
            >
                <SheetHeader className="border-b">
                    <SheetTitle>{t('history.title')}</SheetTitle>
                    <SheetDescription>
                        {name === null ? (
                            t('history.description')
                        ) : (
                            <bdi
                                className="font-persian"
                                lang={file === MANIFEST_FILE ? undefined : 'fa'}
                            >
                                {name}
                            </bdi>
                        )}
                    </SheetDescription>
                </SheetHeader>
                {selected ? (
                    <VersionDetail
                        expectedSha={
                            newer?.baseSha === baseSha ? newer.sha256 : baseSha
                        }
                        file={file}
                        isCurrent={index === 0 && hasText(selected)}
                        isDirty={isDirty}
                        newer={newer}
                        onBack={() => {
                            setSelected(null);
                        }}
                        onNewer={(sha256) => {
                            setNewer({ baseSha, sha256 });
                            page.reload();
                        }}
                        onRestored={() => {
                            changeOpen(false);
                            onRestored();
                        }}
                        previous={versions[index + 1] ?? null}
                        version={selected}
                    />
                ) : (
                    <VersionList
                        focused={lastOpened}
                        isBookOrder={file === MANIFEST_FILE}
                        onSelect={(version) => {
                            setSelected(version);
                            setLastOpened(version.revision);
                        }}
                        page={page}
                        versions={versions}
                    >
                        {hasOlder ? (
                            <Button
                                className="m-3"
                                disabled={isLoadingOlder}
                                onClick={() => {
                                    void loadOlder();
                                }}
                                variant="outline"
                            >
                                {isLoadingOlder ? <Spinner /> : null}
                                {t('history.older')}
                            </Button>
                        ) : null}
                    </VersionList>
                )}
            </SheetContent>
        </Sheet>
    );
}

function VersionList({
    children,
    focused,
    isBookOrder,
    onSelect,
    page,
    versions,
}: Readonly<{
    children: ReactNode;
    focused: null | string;
    isBookOrder: boolean;
    onSelect: (version: FileVersion) => void;
    page: Reloadable<HistoryPage>;
    versions: readonly FileVersion[];
}>) {
    const t = useTranslations('editor.history');
    const byline = useByline(useNow(EVERY_MINUTE));
    if (page.state === LoadState.Loading) {
        return (
            <div className="flex flex-col gap-2 p-4">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
            </div>
        );
    }
    if (page.state === LoadState.Failed) {
        return (
            <FailedLoad
                className="p-4"
                failure={page.failure}
                onRetry={page.reload}
            />
        );
    }
    if (versions.length === 0) {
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
                {versions.map((version, index) => (
                    <li key={version.revision}>
                        <VersionRow
                            byline={byline(version)}
                            isBookOrder={isBookOrder}
                            isCurrent={index === 0 && hasText(version)}
                            isFocused={version.revision === focused}
                            onSelect={onSelect}
                            version={version}
                        />
                    </li>
                ))}
            </ol>
            {children}
        </ScrollArea>
    );
}

function VersionRow({
    byline,
    isBookOrder,
    isCurrent,
    isFocused,
    onSelect,
    version,
}: Readonly<{
    byline: string;
    isBookOrder: boolean;
    isCurrent: boolean;
    isFocused: boolean;
    onSelect: (version: FileVersion) => void;
    version: FileVersion;
}>) {
    const t = useTranslations('editor');
    const history = useTranslations('editor.history');
    const diff = useTranslations('editor.diff');
    const format = useFormat();
    const { change, kind } = version;
    return (
        <ItemButton
            onClick={() => {
                onSelect(version);
            }}
            ref={isFocused ? focusNow : undefined}
            size="sm"
        >
            <ItemMedia variant="icon">
                <FileClockIcon />
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="w-full flex-wrap">
                    {t(`history.${VERSION_LABELS[kind]}`)}
                    {isCurrent ? <CurrentBadge /> : null}
                </ItemTitle>
                <ItemDescription className="line-clamp-none text-xs">
                    {byline}
                </ItemDescription>
                {change === null ? null : (
                    <span className="text-xs/relaxed text-muted-foreground">
                        {changeText(change, diff, format)}
                    </span>
                )}
                {change === null || change.excerpt === '' ? null : (
                    <span className="text-sm/relaxed">
                        {history.rich('excerpt', {
                            quote: (words) =>
                                isBookOrder ? (
                                    <bdi dir="ltr">{words}</bdi>
                                ) : (
                                    <Persian>{words}</Persian>
                                ),
                            text: change.excerpt,
                        })}
                    </span>
                )}
            </ItemContent>
        </ItemButton>
    );
}
