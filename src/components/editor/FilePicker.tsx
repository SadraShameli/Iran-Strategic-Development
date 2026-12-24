'use client';

import {
    FilePenLineIcon,
    NotebookTextIcon,
    PlusIcon,
    SettingsIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import { Persian } from '~/components/book/Persian';
import { useEditing } from '~/components/editor/EditingProvider';
import { FailureMessage } from '~/components/editor/FailureMessage';
import { Badge } from '~/components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '~/components/ui/command';
import { Skeleton } from '~/components/ui/skeleton';
import { useBookEdits } from '~/hooks/useBookEdits';
import { LoadState, useLoaded } from '~/hooks/useLoaded';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { editHref, MANIFEST_FILE } from '~/lib/book/editing/editTargets';
import {
    type PickerItem,
    PickerItemKind,
    pickerSections,
} from '~/lib/book/editing/pickerSections';
import { textMatcher } from '~/lib/book/search/textMatcher';
import { useRouter } from '~/lib/i18n/navigation';

export function FilePicker() {
    const { api } = useEditing();
    const { snapshot } = useSnapshot();
    const router = useRouter();
    const edits = useBookEdits();
    const t = useTranslations('editor');
    const loadFiles = useCallback(() => api.files(), [api]);
    const files = useLoaded(loadFiles);
    const structure = useMemo(
        () => (snapshot ? bookStructure(snapshot) : []),
        [snapshot],
    );
    const sections = useMemo(
        () =>
            files.state === LoadState.Ready
                ? pickerSections(
                      files.value.files,
                      structure,
                      t,
                      files.value.removed,
                  )
                : [],
        [files, structure, t],
    );

    const open = (item: PickerItem) => {
        if (item.kind === PickerItemKind.File) {
            router.push(editHref(item.file));
            return;
        }
        if (edits.manifestSha === null) return;
        void edits.startWriting(item.ref, {
            expectation: { title: item.title },
            manifestSha: edits.manifestSha,
        });
    };

    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 lg:p-6">
            <Card>
                <CardHeader>
                    <CardTitle>{t('picker.title')}</CardTitle>
                    <CardDescription>{t('picker.description')}</CardDescription>
                </CardHeader>
                <CardContent>
                    {files.state === LoadState.Failed ? (
                        <p className="text-sm text-destructive">
                            <FailureMessage failure={files.failure} />
                        </p>
                    ) : files.state === LoadState.Loading ? (
                        <div className="flex flex-col gap-2">
                            <Skeleton className="h-9 w-full" />
                            <Skeleton className="h-9 w-full" />
                            <Skeleton className="h-9 w-full" />
                        </div>
                    ) : (
                        <Command
                            className="rounded-lg border"
                            filter={matchingRow}
                            label={t('picker.search')}
                        >
                            <CommandInput placeholder={t('picker.search')} />
                            <CommandList
                                className="max-h-[min(60svh,36rem)]"
                                label={t('picker.title')}
                            >
                                <CommandEmpty>{t('picker.empty')}</CommandEmpty>
                                {sections.map((section) => (
                                    <CommandGroup
                                        heading={
                                            section.title ===
                                            null ? undefined : (
                                                <Persian>
                                                    {section.title}
                                                </Persian>
                                            )
                                        }
                                        key={section.key}
                                    >
                                        {section.items.map((item) => (
                                            <PickerRow
                                                canStart={edits.isReady}
                                                item={item}
                                                key={
                                                    item.kind ===
                                                    PickerItemKind.File
                                                        ? item.file
                                                        : `${item.ref.kind}-${String(item.ref.number)}`
                                                }
                                                onOpen={open}
                                            />
                                        ))}
                                    </CommandGroup>
                                ))}
                            </CommandList>
                        </Command>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

function matchingRow(value: string, query: string): number {
    const isMatch = textMatcher(query);
    return isMatch === null || isMatch(value) ? 1 : 0;
}

function PickerRow({
    canStart,
    item,
    onOpen,
}: Readonly<{
    canStart: boolean;
    item: PickerItem;
    onOpen: (item: PickerItem) => void;
}>) {
    const t = useTranslations('editor');
    const name = item.title ? `${item.label}: ${item.title}` : item.label;
    const value = `${name} ${
        item.kind === PickerItemKind.File ? item.file : t('picker.planned')
    }`;
    return (
        <CommandItem
            disabled={item.kind === PickerItemKind.Planned && !canStart}
            onSelect={() => {
                onOpen(item);
            }}
            value={value}
        >
            {item.kind === PickerItemKind.Planned ? (
                <PlusIcon />
            ) : item.file === MANIFEST_FILE ? (
                <SettingsIcon />
            ) : item.isNote ? (
                <NotebookTextIcon />
            ) : (
                <FilePenLineIcon />
            )}
            <Persian className="min-w-0 flex-1 truncate text-start">
                {name}
            </Persian>
            {item.kind === PickerItemKind.Planned ? (
                <Badge
                    className="font-normal text-muted-foreground"
                    variant="outline"
                >
                    {t('picker.startWriting')}
                </Badge>
            ) : (
                <span
                    className="max-w-48 shrink-0 truncate font-mono text-[0.6875rem] text-muted-foreground sm:max-w-72"
                    dir="ltr"
                >
                    {item.file.replace('content/book/', '')}
                </span>
            )}
        </CommandItem>
    );
}
