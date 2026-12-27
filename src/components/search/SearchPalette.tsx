'use client';

import { cn } from 'cn';
import { FileTextIcon, ListIcon, ListPlusIcon, SearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    use,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import {
    bookHref,
    parsePageInput,
    scopeHref,
} from '~/components/book/bookLocation';
import { BookText } from '~/components/book/BookText';
import {
    DashboardRoute,
    isCurrentRoute,
} from '~/components/dashboard/navigation';
import { LeafBadge, PlannedBadge } from '~/components/entry/EntryBadges';
import type { Searcher } from '~/components/search/createSearcher';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { matchLeaves } from '~/components/search/matchLeaves';
import { useSearcher } from '~/components/search/SearcherProvider';
import {
    hitScope,
    resultHref,
    searchHref,
} from '~/components/search/searchLocation';
import { snippetDirection } from '~/components/search/snippetDirection';
import { typedDirection } from '~/components/search/typedDirection';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { NothingFound } from '~/components/state/NothingFound';
import { Button } from '~/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '~/components/ui/command';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { ShortcutKeys } from '~/components/ui/kbd';
import {
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '~/components/ui/sidebar';
import { SkeletonRows } from '~/components/ui/skeleton';
import { IconTooltip } from '~/components/ui/tooltip';
import { WindowClose } from '~/components/ui/window-parts';
import { useAskAgain } from '~/hooks/useAskAgain';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import {
    bookGroups,
    type BookLeaf,
    bookLeaves,
    type BookNode,
    bookStructure,
    leafEntry,
    leafKey,
    leafScope,
    scopeKey,
} from '~/lib/book/editing/bookStructure';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { entryName, entryTitle } from '~/lib/book/labels';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { isModShortcut, MOD_KEY } from '~/lib/i18n/keyPress';
import { usePathname, useRouter } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

const PALETTE_LIMIT = 8;
const LEAF_LIMIT = 6;
const DEBOUNCE_MS = 80;
const DRAWER_BUTTON = '[data-slot="sidebar-trigger"]';
const NO_NODES: readonly BookNode[] = [];

const COMMAND_CLASS =
    '**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]]:px-2 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-2.5';

const OpenPaletteContext = createContext<(() => void) | null>(null);

export interface SearchPaletteDialogProps {
    readonly isOpen: boolean;
    readonly onNavigate: (href: string) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly pageCount: number;
    readonly searcher: null | Searcher;
    readonly status: SnapshotStatus;
    readonly structure: readonly BookNode[];
}

export function SearchButton({ className }: Readonly<{ className?: string }>) {
    const t = useTranslations('search');
    const openPalette = useOpenPalette();
    if (useIsSearchPage()) return null;
    return (
        <IconTooltip label={t('label')} shortcut="Control+K">
            <Button
                aria-haspopup="dialog"
                aria-label={t('label')}
                className={className}
                onClick={({ currentTarget }) => {
                    currentTarget.focus({ focusVisible: false });
                    openPalette();
                }}
                size="icon"
                variant="ghost"
            >
                <SearchIcon />
            </Button>
        </IconTooltip>
    );
}

export function SearchField() {
    const t = useTranslations('search');
    const openPalette = useOpenPalette();
    const { setOpenMobile } = useSidebar();
    if (useIsSearchPage()) return null;
    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                aria-haspopup="dialog"
                className="rounded-lg text-muted-foreground"
                onClick={({ currentTarget }) => {
                    currentTarget.focus({ focusVisible: false });
                    setOpenMobile(false);
                    openPalette();
                }}
                tooltip={t('label')}
                variant="outline"
            >
                <SearchIcon />
                <span className="min-w-0 flex-1 truncate">
                    {t('placeholder')}
                </span>
                <ShortcutKeys keys={[MOD_KEY, 'K']} />
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

export function SearchPaletteDialog({
    isOpen,
    onNavigate,
    onOpenChange,
    pageCount,
    searcher,
    status,
    structure,
}: SearchPaletteDialogProps) {
    const t = useTranslations('search');
    const format = useFormat();
    const { remember, restore } = useReturnFocus(DRAWER_BUTTON);
    const inputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [chosen, setChosen] = useState('');
    const [unfolded, setUnfolded] = useState<null | string>(null);
    const trimmed = query.trim();
    const debounced = useDebouncedValue(trimmed, DEBOUNCE_MS);
    const isSettled = debounced === trimmed;
    const groups = useMemo(() => bookGroups(structure), [structure]);
    const leaves = useMemo(() => bookLeaves(structure), [structure]);
    const leafByKey = useMemo(
        () => new Map(leaves.map((leaf) => [leafKey(leaf), leaf])),
        [leaves],
    );
    const outcome = useMemo(
        () =>
            searcher && debounced
                ? searcher.search({
                      limit: PALETTE_LIMIT,
                      mode: MatchMode.Substring,
                      query: debounced,
                  })
                : null,
        [searcher, debounced],
    );
    const found = useMemo(
        () => (debounced ? matchLeaves(leaves, debounced) : []),
        [leaves, debounced],
    );
    const page = parsePageInput(trimmed, pageCount);
    const isShowingResults = trimmed !== '' && isSettled;
    const hits = isShowingResults ? (outcome?.hits ?? []) : [];
    const matchedLeaves = isShowingResults ? found : [];
    const shownLeaves =
        unfolded === trimmed
            ? matchedLeaves
            : matchedLeaves.slice(0, LEAF_LIMIT);
    const isPastTheEnd =
        pageCount > 0 && (parseWholeNumber(trimmed) ?? 0) > pageCount;
    const lastPage = isPastTheEnd
        ? t('palette.pageCount', {
              count: pageCount,
              total: format.count(pageCount),
          })
        : undefined;
    const firstFolded = matchedLeaves[LEAF_LIMIT];
    const hasResults = hits.length > 0 || matchedLeaves.length > 0;

    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <DialogContent
                className="top-[18%] translate-y-0 overflow-hidden p-0 sm:max-w-xl"
                onCloseAutoFocus={restore}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    remember();
                    inputRef.current?.select();
                    inputRef.current?.focus();
                }}
                showCloseButton={false}
            >
                <DialogHeader className="sr-only">
                    <DialogTitle>{t('label')}</DialogTitle>
                    <DialogDescription>
                        {t('palette.description')}
                    </DialogDescription>
                </DialogHeader>
                <Command
                    className={COMMAND_CLASS}
                    loop
                    onValueChange={setChosen}
                    shouldFilter={false}
                    value={chosen}
                    vimBindings={false}
                >
                    <div className="flex items-center max-md:pe-1.5 pointer-coarse:pe-1.5">
                        <CommandInput
                            className="text-ellipsis"
                            dir={typedDirection(query)}
                            onValueChange={setQuery}
                            placeholder={t('palette.placeholder')}
                            ref={inputRef}
                            value={query}
                            wrapperClassName="min-w-0 flex-1"
                        />
                        <WindowClose />
                    </div>
                    <CommandList
                        className="max-h-[min(60vh,28rem)]"
                        label={t('palette.suggestions')}
                    >
                        <CommandEmpty className="p-0">
                            <NoRows
                                hasChapters={structure.length > 0}
                                hint={lastPage}
                                isReady={searcher !== null}
                                isSettled={isSettled}
                                query={trimmed}
                                status={status}
                            />
                        </CommandEmpty>
                        {lastPage && hasResults ? (
                            <p className="px-4 py-2 text-sm text-muted-foreground">
                                {lastPage}
                            </p>
                        ) : null}
                        {page ? (
                            <CommandGroup heading={t('palette.goTo')}>
                                <CommandItem
                                    onSelect={() => {
                                        onNavigate(bookHref({ page }));
                                    }}
                                    value={`page-${String(page)}`}
                                >
                                    <FileTextIcon />
                                    {t('palette.goToPage', {
                                        page: format.number(page),
                                    })}
                                </CommandItem>
                            </CommandGroup>
                        ) : null}
                        {trimmed === ''
                            ? groups.map((group) => (
                                  <CommandGroup
                                      heading={
                                          group.part ? (
                                              <BookText
                                                  className="block"
                                                  text={entryName(group.part)}
                                              />
                                          ) : undefined
                                      }
                                      key={group.key}
                                  >
                                      {group.leaves.map((leaf) => (
                                          <LeafCommand
                                              key={leafKey(leaf)}
                                              leaf={leaf}
                                              onNavigate={onNavigate}
                                          />
                                      ))}
                                  </CommandGroup>
                              ))
                            : null}
                        {matchedLeaves.length > 0 ? (
                            <CommandGroup
                                heading={t('palette.chaptersAndNotes')}
                            >
                                {shownLeaves.map((leaf) => (
                                    <LeafCommand
                                        key={leafKey(leaf)}
                                        leaf={leaf}
                                        onNavigate={onNavigate}
                                    />
                                ))}
                                {firstFolded &&
                                shownLeaves.length === LEAF_LIMIT ? (
                                    <CommandItem
                                        onSelect={() => {
                                            setUnfolded(trimmed);
                                            setChosen(leafKey(firstFolded));
                                            inputRef.current?.focus();
                                        }}
                                        value="all-chapters"
                                    >
                                        <ListPlusIcon />
                                        {t('palette.allChapters', {
                                            total: format.count(
                                                matchedLeaves.length,
                                            ),
                                        })}
                                    </CommandItem>
                                ) : null}
                            </CommandGroup>
                        ) : null}
                        {hits.length > 0 ? (
                            <CommandGroup heading={t('palette.matches')}>
                                {hits.map((hit) => {
                                    const scope = hitScope(hit);
                                    const leaf = scope
                                        ? leafByKey.get(scopeKey(scope))
                                        : undefined;
                                    return (
                                        <CommandItem
                                            className="items-start"
                                            dir={snippetDirection(hit.snippet)}
                                            key={hit.blockId}
                                            onSelect={() => {
                                                onNavigate(
                                                    resultHref(
                                                        hit,
                                                        trimmed,
                                                        MatchMode.Substring,
                                                    ),
                                                );
                                            }}
                                            value={hit.blockId}
                                        >
                                            <span className="flex w-24 shrink-0 flex-col gap-0.5 pt-1 text-xs text-muted-foreground">
                                                {leaf ? (
                                                    <BookText
                                                        className="max-w-full self-start wrap-anywhere"
                                                        text={
                                                            leafEntry(leaf)
                                                                .label
                                                        }
                                                    />
                                                ) : null}
                                                <bdi className="self-start">
                                                    {format.pageRange(
                                                        hit.pages,
                                                    )}
                                                </bdi>
                                            </span>
                                            <HighlightedSnippet
                                                className="line-clamp-2 min-w-0 flex-1 text-sm/7"
                                                segments={hit.snippet}
                                            />
                                        </CommandItem>
                                    );
                                })}
                            </CommandGroup>
                        ) : null}
                        {outcome && hits.length > 0 ? (
                            <CommandGroup>
                                <CommandItem
                                    onSelect={() => {
                                        onNavigate(
                                            searchHref({ query: trimmed }),
                                        );
                                    }}
                                    value="see-all-results"
                                >
                                    <ListIcon />
                                    {t('palette.seeAll', {
                                        count: outcome.total,
                                        total: format.count(outcome.total),
                                    })}
                                </CommandItem>
                            </CommandGroup>
                        ) : null}
                    </CommandList>
                </Command>
            </DialogContent>
        </Dialog>
    );
}

export function SearchPaletteProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const askAgain = useAskAgain();
    const { snapshot, status } = useSnapshot();
    const searcher = useSearcher();
    const structure = useMemo(
        () => (snapshot ? bookStructure(snapshot) : NO_NODES),
        [snapshot],
    );

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!isModShortcut(event, 'k')) return;
            event.preventDefault();
            setIsOpen((value) => !value);
        };
        globalThis.addEventListener('keydown', onKeyDown);
        return () => {
            globalThis.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    const openPalette = useCallback(() => {
        setIsOpen(true);
    }, []);

    return (
        <OpenPaletteContext value={openPalette}>
            {children}
            <SearchPaletteDialog
                isOpen={isOpen}
                onNavigate={(href) => {
                    setIsOpen(false);
                    askAgain(href);
                    router.push(href);
                }}
                onOpenChange={setIsOpen}
                pageCount={snapshot?.book.pageCount ?? 0}
                searcher={searcher}
                status={status}
                structure={structure}
            />
        </OpenPaletteContext>
    );
}

function LeafCommand({
    leaf,
    onNavigate,
}: Readonly<{ leaf: BookLeaf; onNavigate: (href: string) => void }>) {
    const entry = leafEntry(leaf);
    return (
        <CommandItem
            onSelect={() => {
                onNavigate(scopeHref(leafScope(leaf)));
            }}
            value={leafKey(leaf)}
        >
            <LeafBadge
                className="min-w-6 group-data-[selected=true]/command-item:bg-card"
                leaf={leaf}
            />
            <BookText
                className={cn(
                    'min-w-0 wrap-anywhere',
                    entry.planned && 'text-muted-foreground',
                )}
                text={entryTitle(entry)}
            />
            {entry.planned ? <PlannedBadge className="ms-auto" /> : null}
        </CommandItem>
    );
}

function NoRows({
    hasChapters,
    hint,
    isReady,
    isSettled,
    query,
    status,
}: Readonly<{
    hasChapters: boolean;
    hint: string | undefined;
    isReady: boolean;
    isSettled: boolean;
    query: string;
    status: SnapshotStatus;
}>) {
    const t = useTranslations('search');
    if (!isReady && status === SnapshotStatus.Loading) {
        return <SkeletonRows barClassName="h-6" className="gap-3 p-4" />;
    }
    if (!isReady && status !== SnapshotStatus.Ready) {
        return <SnapshotEmptyState status={status} />;
    }
    const isEmpty = query === '' || !hasChapters;
    if (!isEmpty && isReady && isSettled) {
        return <NothingFound hint={hint ?? t('results.noMatchesHint')} />;
    }
    return (
        <p className="px-4 py-6 text-center text-sm">
            {t(
                isEmpty
                    ? 'palette.empty'
                    : isReady
                      ? 'palette.searching'
                      : 'unavailableHint',
            )}
        </p>
    );
}

function useIsSearchPage(): boolean {
    return isCurrentRoute(usePathname(), DashboardRoute.Search);
}

function useOpenPalette(): () => void {
    const openPalette = use(OpenPaletteContext);
    if (!openPalette) {
        throw new Error(
            'useOpenPalette must be used within a SearchPaletteProvider.',
        );
    }
    return openPalette;
}
