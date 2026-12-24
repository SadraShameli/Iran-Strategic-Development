'use client';

import { cn } from 'cn';
import {
    FileTextIcon,
    ListIcon,
    NotebookTextIcon,
    SearchIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    use,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from 'react';

import type { Searcher } from '~/components/search/createSearcher';
import type { Translator } from '~/lib/i18n/Translator';

import {
    bookHref,
    parsePageInput,
    scopeHref,
} from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { keyLabel, MOD_KEY } from '~/components/book/viewer/shortcuts';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { matchLeaves } from '~/components/search/matchLeaves';
import { useSearcher } from '~/components/search/SearcherProvider';
import {
    hitScope,
    resultHref,
    searchHref,
} from '~/components/search/searchLocation';
import { Badge } from '~/components/ui/badge';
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
import { Kbd, KbdGroup } from '~/components/ui/kbd';
import { SidebarMenuButton, useSidebar } from '~/components/ui/sidebar';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useIsApplePlatform } from '~/hooks/useIsApplePlatform';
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
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { EntryKind } from '~/lib/book/snapshot';
import { isModShortcut } from '~/lib/i18n/keyPress';
import { useRouter } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

const PALETTE_LIMIT = 8;
const DEBOUNCE_MS = 80;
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
    readonly structure: readonly BookNode[];
}

export function SearchButton({ className }: Readonly<{ className?: string }>) {
    const t = useTranslations('search');
    const openPalette = useOpenPalette();
    return (
        <Button
            aria-label={t('label')}
            className={className}
            onClick={openPalette}
            size="icon"
            variant="ghost"
        >
            <SearchIcon />
        </Button>
    );
}

export function SearchField() {
    const t = useTranslations('search');
    const isApple = useIsApplePlatform();
    const openPalette = useOpenPalette();
    const { setOpenMobile } = useSidebar();
    return (
        <SidebarMenuButton
            aria-label={t('label')}
            className="text-muted-foreground"
            onClick={() => {
                setOpenMobile(false);
                openPalette();
            }}
            tooltip={t('label')}
            variant="outline"
        >
            <SearchIcon />
            <span className="min-w-0 flex-1 truncate">{t('placeholder')}</span>
            <KbdGroup className="shrink-0" dir="ltr">
                <Kbd>{keyLabel(MOD_KEY, isApple)}</Kbd>
                <Kbd>K</Kbd>
            </KbdGroup>
        </SidebarMenuButton>
    );
}

export function SearchPaletteDialog({
    isOpen,
    onNavigate,
    onOpenChange,
    pageCount,
    searcher,
    structure,
}: SearchPaletteDialogProps) {
    const t = useTranslations('search');
    const format = useFormat();
    const [query, setQuery] = useState('');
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

    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <DialogContent
                className="top-[18%] translate-y-0 overflow-hidden p-0 sm:max-w-xl"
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
                    shouldFilter={false}
                    vimBindings={false}
                >
                    <CommandInput
                        onValueChange={setQuery}
                        placeholder={t('palette.placeholder')}
                        value={query}
                    />
                    <CommandList
                        className="max-h-[min(60vh,28rem)]"
                        label={t('palette.suggestions')}
                    >
                        <CommandEmpty>
                            {emptyMessage(
                                trimmed,
                                isSettled,
                                searcher !== null,
                                t,
                            )}
                        </CommandEmpty>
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
                                              <Persian className="block text-start">
                                                  {group.part.label}:{' '}
                                                  {group.part.title}
                                              </Persian>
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
                                {matchedLeaves.map((leaf) => (
                                    <LeafCommand
                                        key={leafKey(leaf)}
                                        leaf={leaf}
                                        onNavigate={onNavigate}
                                    />
                                ))}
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
                                                    <Persian className="max-w-full self-start truncate">
                                                        {leafEntry(leaf).label}
                                                    </Persian>
                                                ) : null}
                                            </span>
                                            <HighlightedSnippet
                                                className="line-clamp-2 min-w-0 flex-1 text-sm"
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
                                        total: format.number(outcome.total),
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
    const { snapshot } = useSnapshot();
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
                    router.push(href);
                }}
                onOpenChange={setIsOpen}
                pageCount={snapshot?.book.pageCount ?? 0}
                searcher={searcher}
                structure={structure}
            />
        </OpenPaletteContext>
    );
}

function emptyMessage(
    query: string,
    isSettled: boolean,
    isReady: boolean,
    t: Translator<'search'>,
): ReactNode {
    if (query === '') return t('palette.empty');
    if (!isReady) return t('unavailableHint');
    return isSettled
        ? t.rich('palette.noMatches', {
              query: (chunks) => <bdi>{chunks}</bdi>,
              text: query,
          })
        : t('palette.searching');
}

function LeafCommand({
    leaf,
    onNavigate,
}: Readonly<{ leaf: BookLeaf; onNavigate: (href: string) => void }>) {
    const t = useTranslations('search');
    const format = useFormat();
    const entry = leafEntry(leaf);
    return (
        <CommandItem
            onSelect={() => {
                onNavigate(scopeHref(leafScope(leaf)));
            }}
            value={leafKey(leaf)}
        >
            <Badge
                className="h-5 min-w-6 justify-center px-1 tabular-nums"
                variant="secondary"
            >
                {leaf.kind === EntryKind.Note ? (
                    <NotebookTextIcon aria-label={t('note')} />
                ) : (
                    format.number(entry.number)
                )}
            </Badge>
            {entry.planned ? (
                <Badge
                    className="font-normal text-muted-foreground"
                    variant="outline"
                >
                    {t('palette.planned')}
                </Badge>
            ) : null}
            <Persian
                className={cn(
                    'min-w-0 flex-1 truncate text-start',
                    entry.planned && 'text-muted-foreground',
                )}
            >
                {entry.title || entry.label}
            </Persian>
        </CommandItem>
    );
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
