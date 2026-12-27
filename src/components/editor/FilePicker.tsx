'use client';

import {
    BookPlusIcon,
    FilePenLineIcon,
    NotebookTextIcon,
    PlusIcon,
    SettingsIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import type { BookFiles } from '~/components/editor/BookApi';
import { useEditing } from '~/components/editor/EditingProvider';
import { freeze } from '~/components/editor/frozenTarget';
import { chapterEditor } from '~/components/editor/LazyChapterEditor';
import { OpeningRows } from '~/components/editor/OpeningEditor';
import {
    StructureDialogKind,
    useStructureDialogs,
} from '~/components/editor/StructureDialogs';
import { FailedLoad } from '~/components/failure/FailedLoad';
import { typedDirection } from '~/components/search/typedDirection';
import { NoBookYet } from '~/components/snapshot/NoBookYet';
import { NothingFound } from '~/components/state/NothingFound';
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
import { InputGroupButton } from '~/components/ui/input-group';
import { IconTooltip } from '~/components/ui/tooltip';
import { useAhead } from '~/hooks/useAhead';
import { useBookEdits } from '~/hooks/useBookEdits';
import { useIntent } from '~/hooks/useIntent';
import { LoadState, useLoaded } from '~/hooks/useLoaded';
import { useSnapshot } from '~/hooks/useSnapshot';
import {
    bookLeaves,
    bookStructure,
    findLeaf,
} from '~/lib/book/editing/bookStructure';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { editHref } from '~/lib/book/editing/editTargets';
import {
    type PickerItem,
    PickerItemKind,
    pickerSections,
} from '~/lib/book/editing/pickerSections';
import { entryName, searchedNames } from '~/lib/book/labels';
import { hasNoBook } from '~/lib/book/newBook';
import { textMatcher } from '~/lib/book/search/textMatcher';
import { useRouter } from '~/lib/i18n/navigation';

export function FilePicker() {
    const { api } = useEditing();
    const { snapshot } = useSnapshot();
    const router = useRouter();
    const edits = useBookEdits();
    const openDialog = useStructureDialogs();
    const t = useTranslations('editor');
    const table = useTranslations('table');
    useAhead(chapterEditor);
    const inputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const loadFiles = useCallback(() => api.files(), [api]);
    const files = useLoaded(loadFiles);
    const structure = useMemo(
        () => (snapshot ? bookStructure(snapshot) : []),
        [snapshot],
    );
    const order = snapshot?.manifestSha ?? null;
    const loadedOrder = useRef(order);
    const { reload } = files;
    useEffect(() => {
        const before = loadedOrder.current;
        loadedOrder.current = order;
        if (before !== null && before !== order) reload();
    }, [order, reload]);
    const [shown, setShown] = useState<BookFiles | null>(null);
    if (files.state === LoadState.Ready && files.value !== shown) {
        setShown(files.value);
    }
    const sections = useMemo(
        () => (shown === null ? [] : pickerSections(shown, structure, t)),
        [shown, structure, t],
    );

    const open = (item: PickerItem) => {
        if (item.kind === PickerItemKind.File) {
            router.push(editHref(item.file));
            return;
        }
        if (edits.manifestSha === null) return;
        if (item.kind === PickerItemKind.PutBack) {
            openDialog({
                frozen: freeze(null, structure, edits.manifestSha),
                kind: StructureDialogKind.PutBack,
                text: {
                    file: item.file,
                    noteLabel: shown?.looseNotes[item.file] ?? null,
                    title: item.title,
                },
            });
            return;
        }
        const node = findLeaf(bookLeaves(structure), item.ref);
        if (node === undefined) return;
        openDialog({
            frozen: freeze(node, structure, edits.manifestSha),
            kind: StructureDialogKind.Start,
        });
    };

    const intent = useIntent(fileAt, (file) => {
        api.prepare(file);
    });

    const isNew = snapshot !== null && hasNoBook(snapshot);
    if (isNew && shown !== null && sections.length === 0) {
        return <NoBookYet />;
    }

    return (
        <div
            className="mx-auto flex w-full max-w-3xl flex-col gap-4 page-inset"
            {...intent}
        >
            <Card>
                <CardHeader>
                    <CardTitle>{t('picker.title')}</CardTitle>
                    <CardDescription>{t('picker.description')}</CardDescription>
                </CardHeader>
                <CardContent>
                    {shown === null && files.state === LoadState.Failed ? (
                        <FailedLoad failure={files.failure} onRetry={reload} />
                    ) : shown === null ? (
                        <OpeningRows />
                    ) : (
                        <Command
                            className="overflow-visible bg-transparent"
                            filter={matchingRow}
                            label={t('picker.search')}
                        >
                            <CommandInput
                                dir={typedDirection(query)}
                                onValueChange={setQuery}
                                placeholder={t('picker.search')}
                                ref={inputRef}
                                value={query}
                                wrapperClassName="mx-0 mt-0"
                            >
                                {query === '' ? null : (
                                    <IconTooltip label={table('clear')}>
                                        <InputGroupButton
                                            aria-label={table('clear')}
                                            className="-me-1"
                                            onClick={() => {
                                                setQuery('');
                                                inputRef.current?.focus();
                                            }}
                                            onKeyDown={(event) => {
                                                event.stopPropagation();
                                            }}
                                            size="icon-xs"
                                        >
                                            <XIcon />
                                        </InputGroupButton>
                                    </IconTooltip>
                                )}
                            </CommandInput>
                            <CommandList
                                className="max-h-none overflow-visible overscroll-auto"
                                label={t('picker.title')}
                            >
                                <CommandEmpty className="p-0">
                                    <NothingFound
                                        hint={t('picker.emptyHint')}
                                    />
                                </CommandEmpty>
                                {sections.map((section) => (
                                    <CommandGroup
                                        className={
                                            section.hint === undefined
                                                ? undefined
                                                : 'mt-4 border-t pt-3'
                                        }
                                        heading={
                                            section.title ===
                                            null ? undefined : (
                                                <bdi>
                                                    <MarkedText
                                                        text={section.title}
                                                    />
                                                </bdi>
                                            )
                                        }
                                        key={section.key}
                                    >
                                        {section.items.map((item) => (
                                            <PickerRow
                                                canStart={edits.isReady}
                                                item={item}
                                                key={rowKey(item)}
                                                onOpen={open}
                                            />
                                        ))}
                                        {section.hint === undefined ? null : (
                                            <p className="px-2 pb-2 text-xs/relaxed text-muted-foreground">
                                                {section.hint}
                                            </p>
                                        )}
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

function fileAt(element: Element): null | string {
    return element.closest<HTMLElement>('[data-file]')?.dataset.file ?? null;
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
    if (item.kind === PickerItemKind.PutBack) {
        const label = t('picker.putBack', { title: item.title });
        return (
            <CommandItem
                className="scroll-mt-16 items-start py-2 ps-8 text-muted-foreground pointer-coarse:py-3 [&>svg]:mt-0.5"
                disabled={!canStart}
                onSelect={() => {
                    onOpen(item);
                }}
                value={label}
            >
                <BookPlusIcon />
                <span className="min-w-0 flex-1 wrap-anywhere">
                    <MarkedText text={label} />
                </span>
            </CommandItem>
        );
    }
    const name = entryName(item);
    const isBookOrder =
        item.kind === PickerItemKind.File && item.file === MANIFEST_FILE;
    const value = `${searchedNames(item).join(' ')} ${
        item.kind === PickerItemKind.File ? item.file : t('picker.planned')
    }`;
    return (
        <CommandItem
            className="scroll-mt-16 items-start py-2 pointer-coarse:py-3 [&>svg]:mt-0.5"
            data-file={
                item.kind === PickerItemKind.File ? item.file : undefined
            }
            disabled={item.kind === PickerItemKind.Planned && !canStart}
            onSelect={() => {
                onOpen(item);
            }}
            value={value}
        >
            {item.kind === PickerItemKind.Planned ? (
                <PlusIcon />
            ) : isBookOrder ? (
                <SettingsIcon />
            ) : item.isNote ? (
                <NotebookTextIcon />
            ) : (
                <FilePenLineIcon />
            )}
            <span className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-1.5 sm:flex-row sm:justify-between">
                <span className="min-w-0 wrap-anywhere">
                    {isBookOrder ? (
                        name
                    ) : (
                        <bdi>
                            <MarkedText text={name} />
                        </bdi>
                    )}
                </span>
                {item.kind === PickerItemKind.Planned ? (
                    <Badge
                        className="font-normal text-muted-foreground"
                        variant="outline"
                    >
                        {t('picker.startWriting')}
                    </Badge>
                ) : null}
            </span>
        </CommandItem>
    );
}

function rowKey(item: PickerItem): string {
    switch (item.kind) {
        case PickerItemKind.File: {
            return item.file;
        }
        case PickerItemKind.Planned: {
            return `${item.ref.kind}-${String(item.ref.number)}`;
        }
        case PickerItemKind.PutBack: {
            return `back-${item.file}`;
        }
    }
}
