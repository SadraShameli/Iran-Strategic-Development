'use client';

import type { KeyboardEvent, ReactNode } from 'react';

import { cn } from 'cn';
import {
    ArrowLeftIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    CornerDownLeftIcon,
    ListTreeIcon,
    NotebookTextIcon,
    SearchIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type RefCallback,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { MessageKey } from '~/lib/i18n/Translator';

import { bookHref, scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { keyLabel, MOD_KEY } from '~/components/book/viewer/shortcuts';
import { ViewerStatus } from '~/components/book/viewer/types';
import {
    useViewerController,
    useViewerSelector,
} from '~/components/book/ViewerProvider';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from '~/components/ui/input-group';
import { Kbd, KbdGroup } from '~/components/ui/kbd';
import { ScrollArea } from '~/components/ui/scroll-area';
import { useIsMobile } from '~/hooks/use-mobile';
import { useIsApplePlatform } from '~/hooks/useIsApplePlatform';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import {
    pickerEntries,
    pickerGroups,
    type PickerHit,
    type PickerRow,
    placeOf,
    searchOutline,
    sectionRows,
    stepNode,
    visibleRows,
} from '~/lib/book/outlinePicker';
import { NavKind, type NavNode, navTree } from '~/lib/book/outlineTree';
import { isModShortcut } from '~/lib/i18n/keyPress';
import { TextDirection } from '~/lib/i18n/Locale';
import { useRouter } from '~/lib/i18n/navigation';
import { useDirection } from '~/lib/i18n/useDirection';

enum Pane {
    Chapters = 'chapters',
    Sections = 'sections',
}

export interface OutlineNavigatorDialogProps {
    readonly activePage: null | number;
    readonly isOpen: boolean;
    readonly onGo: (node: NavNode) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly tree: readonly NavNode[];
}

interface OptionProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isActive: boolean;
    readonly isHere?: boolean;
    readonly node: NavNode;
    readonly onActivate: () => void;
    readonly onDoubleClick?: () => void;
}

const NO_NODES: readonly NavNode[] = [];
const NONE_OPEN: ReadonlySet<string> = new Set();
const CHAPTERS_ID = 'outline-chapters';
const SECTIONS_ID = 'outline-sections';
const RESULTS_ID = 'outline-results';
const FIT_WIDTH = '[&_[data-slot=scroll-area-viewport]>div]:block!';

const OPEN_LABEL: Readonly<Record<NavKind, MessageKey<'dashboard.navigator'>>> =
    {
        [NavKind.Chapter]: 'openChapter',
        [NavKind.Note]: 'openNote',
        [NavKind.Part]: 'openPart',
        [NavKind.Section]: 'openSection',
        [NavKind.Subsection]: 'openSubsection',
    };

const COLUMN_KEYS: Readonly<
    Record<TextDirection, Readonly<Record<'back' | 'forward', string>>>
> = {
    [TextDirection.LeftToRight]: { back: 'ArrowLeft', forward: 'ArrowRight' },
    [TextDirection.RightToLeft]: { back: 'ArrowRight', forward: 'ArrowLeft' },
};

export function OutlineNavigator() {
    const t = useTranslations('dashboard.navigator');
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const controller = useViewerController();
    const { snapshot } = useSnapshot();
    const isApple = useIsApplePlatform();
    const activePage = useViewerSelector(
        (state) => (state.status === ViewerStatus.Ready ? state.page : null),
        null,
    );
    const tree = useMemo(
        () => (snapshot ? navTree(bookStructure(snapshot)) : NO_NODES),
        [snapshot],
    );

    useEffect(() => {
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if (!isModShortcut(event, 'j')) return;
            event.preventDefault();
            setIsOpen((value) => !value);
        };
        globalThis.addEventListener('keydown', onKeyDown);
        return () => {
            globalThis.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    const onGo = (node: NavNode) => {
        setIsOpen(false);
        const destination =
            node.top === null
                ? { page: node.page }
                : { page: node.page, top: node.top };
        if (controller) {
            controller.goTo(destination);
            return;
        }
        router.push(
            node.scope ? scopeHref(node.scope) : bookHref({ page: node.page }),
        );
    };

    return (
        <>
            <Button
                aria-label={t('openOutline')}
                className="size-8 justify-between gap-2 px-2 font-normal text-muted-foreground @3xl/bar:w-auto @3xl/bar:px-2.5 @4xl/bar:pe-1.5"
                onClick={() => {
                    setIsOpen(true);
                }}
                variant="outline"
            >
                <span className="flex items-center gap-2">
                    <ListTreeIcon />
                    <span className="hidden @3xl/bar:inline">
                        {t('outline')}
                    </span>
                </span>
                <KbdGroup className="hidden @4xl/bar:inline-flex" dir="ltr">
                    <Kbd>{keyLabel(MOD_KEY, isApple)}</Kbd>
                    <Kbd>J</Kbd>
                </KbdGroup>
            </Button>
            <OutlineNavigatorDialog
                activePage={activePage}
                isOpen={isOpen}
                onGo={onGo}
                onOpenChange={setIsOpen}
                tree={tree}
            />
        </>
    );
}

export function OutlineNavigatorDialog({
    activePage,
    isOpen,
    onGo,
    onOpenChange,
    tree,
}: OutlineNavigatorDialogProps) {
    const t = useTranslations('dashboard.navigator');
    const columnKeys = COLUMN_KEYS[useDirection()];
    const isMobile = useIsMobile();
    const inputRef = useRef<HTMLInputElement>(null);
    const groups = useMemo(() => pickerGroups(tree), [tree]);
    const entries = useMemo(() => pickerEntries(tree), [tree]);
    const place = useMemo(() => placeOf(tree, activePage), [tree, activePage]);
    const [query, setQuery] = useState('');
    const [pane, setPane] = useState(Pane.Chapters);
    const [entryId, setEntryId] = useState<null | string>(null);
    const [rowId, setRowId] = useState<null | string>(null);
    const [hitId, setHitId] = useState<null | string>(null);

    const entry =
        entries.find((candidate) => candidate.id === entryId) ??
        place.entry ??
        entries[0] ??
        null;
    const [open, setOpen] = useState<ReadonlySet<string>>(NONE_OPEN);
    const allRows = useMemo(() => sectionRows(entry), [entry]);
    const rows = useMemo(() => visibleRows(allRows, open), [allRows, open]);
    const rowNodes = useMemo(() => rows.map(({ node }) => node), [rows]);
    const row = rowNodes.find((node) => node.id === rowId) ?? null;
    const hits = useMemo(() => searchOutline(tree, query), [tree, query]);
    const hitNodes = useMemo(() => hits.map(({ node }) => node), [hits]);
    const hit = hits.find(({ node }) => node.id === hitId) ?? hits[0] ?? null;
    const isSearching = query.trim() !== '';
    const activeId = isSearching
        ? hit?.node.id
        : pane === Pane.Sections
          ? row?.id
          : entry?.id;

    useEffect(() => {
        if (!isOpen || activeId === undefined) return;
        globalThis.document
            .querySelector(`#${CSS.escape(optionId(activeId))}`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [activeId, isOpen]);

    const reset = () => {
        setQuery('');
        setPane(Pane.Chapters);
        const placed = sectionRows(place.entry).find(
            ({ node }) => node.id === place.section?.id,
        );
        setOpen(NONE_OPEN);
        setEntryId(place.entry?.id ?? null);
        setRowId(placed?.parent?.id ?? placed?.node.id ?? null);
        setHitId(null);
    };

    const chooseEntry = (node: NavNode) => {
        setEntryId(node.id);
        setRowId(null);
        setPane(isMobile ? Pane.Sections : Pane.Chapters);
    };

    const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const delta = event.key === 'ArrowDown' ? 1 : -1;
            setHitId(
                stepNode(hitNodes, hit?.node.id ?? null, delta)?.id ?? null,
            );
        } else if (hit && event.key === 'Enter') {
            event.preventDefault();
            onGo(hit.node);
        }
    };

    const toggle = (node: NavNode, isOpening: boolean) => {
        setOpen((current) => {
            const next = new Set(current);
            if (isOpening) next.add(node.id);
            else next.delete(node.id);
            return next;
        });
    };

    const onBrowseKey = (event: KeyboardEvent<HTMLInputElement>) => {
        const delta = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (delta !== undefined) {
            event.preventDefault();
            if (pane === Pane.Chapters) {
                setEntryId(
                    stepNode(entries, entry?.id ?? null, delta)?.id ?? null,
                );
                setRowId(null);
            } else {
                setRowId(
                    stepNode(rowNodes, row?.id ?? null, delta)?.id ?? null,
                );
            }
        } else if (event.key === columnKeys.forward && rows.length > 0) {
            event.preventDefault();
            const isInSections = pane === Pane.Sections;
            if (
                isInSections &&
                row &&
                !open.has(row.id) &&
                row.children.length > 0
            ) {
                toggle(row, true);
                return;
            }
            setPane(Pane.Sections);
            setRowId(row?.id ?? rows[0]?.node.id ?? null);
        } else if (event.key === columnKeys.back) {
            event.preventDefault();
            const current = rows.find((item) => item.node.id === row?.id);
            const isInSections = pane === Pane.Sections;
            if (isInSections && row && open.has(row.id)) {
                toggle(row, false);
            } else if (isInSections && current?.parent) {
                setRowId(current.parent.id);
            } else {
                setPane(Pane.Chapters);
            }
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const target = pane === Pane.Sections ? (row ?? entry) : entry;
            if (target) onGo(target);
        }
    };

    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <DialogContent
                className="flex h-[min(88vh,52rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
                onEscapeKeyDown={(event) => {
                    if (!isSearching) return;
                    event.preventDefault();
                    setQuery('');
                }}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    reset();
                    inputRef.current?.focus();
                }}
                showCloseButton={false}
            >
                <DialogHeader className="sr-only">
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('description')}</DialogDescription>
                </DialogHeader>
                <div className="border-b p-3">
                    <InputGroup className="h-11">
                        <InputGroupAddon>
                            <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupInput
                            aria-activedescendant={
                                activeId === undefined
                                    ? undefined
                                    : optionId(activeId)
                            }
                            aria-autocomplete="list"
                            aria-controls={
                                isSearching
                                    ? RESULTS_ID
                                    : pane === Pane.Sections
                                      ? SECTIONS_ID
                                      : CHAPTERS_ID
                            }
                            aria-expanded
                            aria-label={t('search')}
                            className="text-base"
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setHitId(null);
                            }}
                            onKeyDown={isSearching ? onSearchKey : onBrowseKey}
                            placeholder={t('searchPlaceholder')}
                            ref={inputRef}
                            role="combobox"
                            value={query}
                        />
                    </InputGroup>
                </div>
                {isSearching ? (
                    <SearchResults
                        activeId={hit?.node.id ?? null}
                        hits={hits}
                        onActivate={(node) => {
                            setHitId(node.id);
                        }}
                        onGo={onGo}
                    />
                ) : (
                    <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <ScrollArea
                            className={cn(
                                'min-h-0 md:border-e',
                                FIT_WIDTH,
                                pane === Pane.Sections && 'max-md:hidden',
                            )}
                        >
                            <div
                                aria-label={t('chapters')}
                                className="flex flex-col gap-3 p-2"
                                id={CHAPTERS_ID}
                                role="listbox"
                            >
                                {groups.map((group) => (
                                    <div
                                        aria-label={
                                            group.part
                                                ? `${group.part.label}: ${group.part.title}`
                                                : undefined
                                        }
                                        className="flex flex-col gap-0.5"
                                        key={
                                            group.part?.id ??
                                            group.entries[0]?.id
                                        }
                                        role="group"
                                    >
                                        {group.part ? (
                                            <PartHeading part={group.part} />
                                        ) : null}
                                        {group.entries.map((node) => (
                                            <Option
                                                isActive={node.id === entry?.id}
                                                isHere={
                                                    node.id === place.entry?.id
                                                }
                                                key={node.id}
                                                node={node}
                                                onActivate={() => {
                                                    chooseEntry(node);
                                                }}
                                                onDoubleClick={() => {
                                                    onGo(node);
                                                }}
                                            >
                                                <EntryLine node={node} />
                                            </Option>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                        <SectionsPane
                            activeId={
                                pane === Pane.Sections
                                    ? (row?.id ?? null)
                                    : null
                            }
                            entry={entry}
                            hereId={place.section?.id ?? null}
                            isHidden={pane === Pane.Chapters}
                            onActivate={(node) => {
                                setPane(Pane.Sections);
                                setRowId(node.id);
                            }}
                            onBack={() => {
                                setPane(Pane.Chapters);
                            }}
                            onGo={onGo}
                            onToggle={toggle}
                            open={open}
                            rows={rows}
                        />
                    </div>
                )}
                <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
                    <Hint keys={['↑', '↓']} label={t('move')} />
                    {isSearching ? null : (
                        <Hint keys={['←', '→']} label={t('switchColumn')} />
                    )}
                    <Hint keys={['↵']} label={t('open')} />
                    <Hint
                        keys={['Esc']}
                        label={t(isSearching ? 'clearSearch' : 'close')}
                    />
                </footer>
            </DialogContent>
        </Dialog>
    );
}

function Disclosure({
    isOpen,
    node,
    onToggle,
}: Readonly<{
    isOpen: boolean;
    node: NavNode;
    onToggle: (node: NavNode, isOpening: boolean) => void;
}>) {
    if (node.children.length === 0) {
        return <span aria-hidden className="size-4 shrink-0" />;
    }
    const Icon = isOpen ? ChevronDownIcon : ChevronLeftIcon;
    return (
        <Icon
            aria-hidden
            className="size-4 shrink-0 rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={(event) => {
                event.stopPropagation();
                onToggle(node, !isOpen);
            }}
        />
    );
}

function EntryLine({ node }: Readonly<{ node: NavNode }>) {
    return (
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {node.kind === NavKind.Note ? (
                    <NotebookTextIcon aria-hidden className="size-3" />
                ) : null}
                {node.label}
            </span>
            <span
                className={cn(
                    'w-full truncate text-start text-sm',
                    node.planned && 'text-muted-foreground',
                )}
            >
                {node.title || node.label}
            </span>
        </span>
    );
}

function Hint({
    keys,
    label,
}: Readonly<{ keys: readonly string[]; label: string }>) {
    return (
        <span className="flex items-center gap-1.5">
            <KbdGroup dir="ltr">
                {keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                ))}
            </KbdGroup>
            {label}
        </span>
    );
}

function Option({
    children,
    className,
    isActive,
    isHere = false,
    node,
    onActivate,
    onDoubleClick,
}: OptionProps) {
    return (
        <Button
            aria-current={isHere ? 'location' : undefined}
            aria-selected={isActive}
            className={cn(
                'h-auto w-full justify-between gap-3 px-3 py-2 font-normal whitespace-normal',
                isActive && 'bg-accent text-accent-foreground',
                className,
            )}
            data-active={isActive}
            dir="rtl"
            id={optionId(node.id)}
            onClick={onActivate}
            onDoubleClick={onDoubleClick}
            onMouseDown={(event) => {
                event.preventDefault();
            }}
            role="option"
            tabIndex={-1}
            variant="ghost"
        >
            <Persian className="flex min-w-0 flex-1 items-center justify-between gap-3">
                {children}
            </Persian>
        </Button>
    );
}

function optionId(id: string): string {
    return `outline-option-${id}`;
}

function PartHeading({ part }: Readonly<{ part: NavNode }>) {
    return (
        <Persian
            as="div"
            className="sticky top-0 z-10 truncate bg-background px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground"
        >
            {part.label}: {part.title}
        </Persian>
    );
}

function SearchResults({
    activeId,
    hits,
    onActivate,
    onGo,
}: Readonly<{
    activeId: null | string;
    hits: readonly PickerHit[];
    onActivate: (node: NavNode) => void;
    onGo: (node: NavNode) => void;
}>) {
    const t = useTranslations('dashboard.navigator');
    if (hits.length === 0) {
        return (
            <Empty className="min-h-0 flex-1">
                <EmptyHeader>
                    <EmptyTitle>{t('noMatch')}</EmptyTitle>
                    <EmptyDescription>{t('noMatchHint')}</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }
    return (
        <ScrollArea className={cn('min-h-0 flex-1', FIT_WIDTH)}>
            <div
                aria-label={t('headingsFound')}
                className="flex flex-col gap-0.5 p-2"
                id={RESULTS_ID}
                role="listbox"
            >
                {hits.map(({ node, path, title }) => (
                    <Option
                        isActive={node.id === activeId}
                        key={node.id}
                        node={node}
                        onActivate={() => {
                            onActivate(node);
                            onGo(node);
                        }}
                    >
                        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                            <HighlightedSnippet
                                className="w-full truncate text-start text-sm/6"
                                segments={title}
                            />
                            {path.length > 0 ? (
                                <span className="w-full truncate text-start text-xs text-muted-foreground">
                                    {path
                                        .map((step) => step.label || step.title)
                                        .join(' › ')}
                                </span>
                            ) : null}
                        </span>
                    </Option>
                ))}
            </div>
        </ScrollArea>
    );
}

function SectionsPane({
    activeId,
    entry,
    hereId,
    isHidden,
    onActivate,
    onBack,
    onGo,
    onToggle,
    open,
    rows,
}: Readonly<{
    activeId: null | string;
    entry: NavNode | null;
    hereId: null | string;
    isHidden: boolean;
    onActivate: (node: NavNode) => void;
    onBack: () => void;
    onGo: (node: NavNode) => void;
    onToggle: (node: NavNode, isOpening: boolean) => void;
    open: ReadonlySet<string>;
    rows: readonly PickerRow[];
}>) {
    const t = useTranslations('dashboard.navigator');
    const showHere = useCallback<RefCallback<HTMLElement>>((list) => {
        list?.querySelector('[aria-current="location"]')?.scrollIntoView({
            block: 'center',
        });
    }, []);
    if (!entry) return null;
    return (
        <div
            className={cn('flex min-h-0 flex-col', isHidden && 'max-md:hidden')}
        >
            <div className="flex flex-col gap-3 border-b p-4">
                <Button
                    className="self-start md:hidden"
                    onClick={onBack}
                    size="sm"
                    variant="ghost"
                >
                    <ArrowLeftIcon className="rtl:rotate-180" />
                    {t('allChapters')}
                </Button>
                <div className="flex items-start justify-between gap-4 rtl:flex-row-reverse">
                    <Button
                        onClick={() => {
                            onGo(entry);
                        }}
                        size="sm"
                    >
                        <CornerDownLeftIcon />
                        {t(OPEN_LABEL[entry.kind])}
                    </Button>
                    <Persian as="div" className="flex min-w-0 flex-col gap-1">
                        <span className="text-xs text-muted-foreground">
                            {entry.label}
                        </span>
                        <span className="text-lg/snug font-semibold">
                            {entry.title || entry.label}
                        </span>
                    </Persian>
                </div>
            </div>
            {rows.length === 0 ? (
                <Empty className="min-h-0 flex-1">
                    <EmptyHeader>
                        <EmptyTitle>
                            {t(entry.planned ? 'notWritten' : 'noSections')}
                        </EmptyTitle>
                        <EmptyDescription>
                            {t(
                                entry.planned
                                    ? 'notWrittenHint'
                                    : 'noSectionsHint',
                            )}
                        </EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : (
                <ScrollArea
                    className={cn('min-h-0 flex-1', FIT_WIDTH)}
                    key={entry.id}
                >
                    <div
                        aria-label={t('sections')}
                        className="flex flex-col gap-0.5 p-2"
                        id={SECTIONS_ID}
                        ref={showHere}
                        role="listbox"
                    >
                        {rows.map(({ depth, node }) => (
                            <Option
                                className={cn(
                                    depth > 0 && 'ps-9 text-muted-foreground',
                                )}
                                isActive={node.id === activeId}
                                isHere={node.id === hereId}
                                key={node.id}
                                node={node}
                                onActivate={() => {
                                    onActivate(node);
                                    onGo(node);
                                }}
                            >
                                <Disclosure
                                    isOpen={open.has(node.id)}
                                    node={node}
                                    onToggle={onToggle}
                                />
                                <span
                                    className={cn(
                                        'min-w-0 flex-1 truncate text-start',
                                        depth === 0
                                            ? 'text-sm font-medium'
                                            : 'text-sm',
                                    )}
                                >
                                    {node.title}
                                </span>
                            </Option>
                        ))}
                    </div>
                </ScrollArea>
            )}
        </div>
    );
}
