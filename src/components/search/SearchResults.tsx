'use client';

import { cn } from 'cn';
import { SearchIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';

import { MATCH_MODE_OPTIONS } from '~/components/search/matchModes';
import { ResultCard } from '~/components/search/ResultCard';
import { ScopeSelect } from '~/components/search/ScopeSelect';
import {
    BLOCK_KIND_LABELS,
    EVERYWHERE,
} from '~/components/search/searchChoices';
import {
    hitScope,
    isBlockKind,
    isSearchOrder,
    resultHref,
    type SearchFilters,
} from '~/components/search/searchLocation';
import { SearchState } from '~/components/search/SearchState';
import { typedDirection } from '~/components/search/typedDirection';
import { TablePager } from '~/components/table/TablePager';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import { Spinner } from '~/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { IconTooltip } from '~/components/ui/tooltip';
import { useIsScreen } from '~/hooks/useIsScreen';
import {
    bookLeaves,
    type BookNode,
    leafKey,
    scopeKey,
} from '~/lib/book/editing/bookStructure';
import { SearchOrder, type SearchResult } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { isMatchMode, LONGEST_QUERY } from '~/lib/book/search/searchQuery';
import { BlockKind } from '~/lib/book/snapshot';
import type { MessageKey } from '~/lib/i18n/Translator';
import { useFormat } from '~/lib/i18n/useFormat';

const ORDER_LABELS: Readonly<Record<SearchOrder, MessageKey<'search'>>> = {
    [SearchOrder.BestMatch]: 'order.bestMatch',
    [SearchOrder.Book]: 'order.book',
};

const UNDER_HEADER = 'scroll-mt-[calc(var(--header-height)+0.5rem)]';

export interface SearchResultsProps {
    readonly filters: SearchFilters;
    readonly isLoading: boolean;
    readonly isPending: boolean;
    readonly isReady: boolean;
    readonly onFiltersChange: (filters: SearchFilters) => void;
    readonly onOpen: (href: string) => void;
    readonly outcome: null | SearchResult;
    readonly pageSize: number;
    readonly structure: readonly BookNode[];
}

export function SearchResults({
    filters,
    isLoading,
    isPending,
    isReady,
    onFiltersChange,
    onOpen,
    outcome,
    pageSize,
    structure,
}: SearchResultsProps) {
    const t = useTranslations('search');
    const format = useFormat();
    const listId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const summaryRef = useRef<HTMLDivElement>(null);
    const seenPage = useRef<null | string>(null);
    const isCompact = useIsScreen('(width < 40rem)');
    const [activeId, setActiveId] = useState<null | string>(null);
    const hits = useMemo(() => outcome?.hits ?? [], [outcome]);
    const leafByKey = useMemo(
        () =>
            new Map(bookLeaves(structure).map((leaf) => [leafKey(leaf), leaf])),
        [structure],
    );
    const activeIndex = Math.max(
        0,
        hits.findIndex((hit) => hit.blockId === activeId),
    );
    const optionId = (index: number) => `${listId}-option-${String(index)}`;
    const activeOption = hits.length > 0 ? optionId(activeIndex) : undefined;
    const isNarrowed =
        filters.scope !== null ||
        filters.kind !== null ||
        filters.mode !== MatchMode.Substring;

    useEffect(() => {
        inputRef.current?.focus({ preventScroll: true });
    }, []);

    const shownPage = outcome
        ? `${String(pageSize)}/${String(outcome.page)}`
        : null;
    useEffect(() => {
        const isTurned = seenPage.current !== null && shownPage !== null;
        if (isTurned && seenPage.current !== shownPage) {
            showTop(summaryRef.current);
        }
        seenPage.current = shownPage;
    }, [shownPage]);

    const change = (patch: Partial<SearchFilters>) => {
        onFiltersChange({ ...filters, page: 1, ...patch });
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (hits.length === 0) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            const next = Math.min(
                Math.max(activeIndex + step, 0),
                hits.length - 1,
            );
            setActiveId(hits[next]?.blockId ?? null);
            listRef.current?.children
                .item(next)
                ?.scrollIntoView({ block: 'nearest' });
        } else if (event.key === 'Enter') {
            const hit = hits[activeIndex];
            if (!hit) return;
            event.preventDefault();
            if (isPending) return;
            onOpen(resultHref(hit, filters.query, filters.mode));
        }
    };

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 page-inset">
            <div className="flex flex-col gap-3">
                <InputGroup className="h-10">
                    <InputGroupInput
                        aria-activedescendant={activeOption}
                        aria-autocomplete="list"
                        aria-controls={listId}
                        aria-expanded={hits.length > 0}
                        aria-label={t('label')}
                        className="text-base"
                        dir={typedDirection(filters.query)}
                        enterKeyHint="search"
                        maxLength={LONGEST_QUERY}
                        onChange={(event) => {
                            change({ query: event.target.value });
                        }}
                        onKeyDown={onKeyDown}
                        placeholder={t('placeholder')}
                        ref={inputRef}
                        role="combobox"
                        type="text"
                        value={filters.query}
                    />
                    <InputGroupAddon>
                        <SearchIcon />
                    </InputGroupAddon>
                    <InputGroupAddon align="inline-end">
                        {isPending ? <Spinner /> : null}
                        {filters.query ? (
                            <IconTooltip label={t('results.clear')}>
                                <InputGroupButton
                                    aria-label={t('results.clear')}
                                    onClick={() => {
                                        change({ query: '' });
                                        inputRef.current?.focus();
                                    }}
                                    size="icon-xs"
                                >
                                    <XIcon />
                                </InputGroupButton>
                            </IconTooltip>
                        ) : null}
                    </InputGroupAddon>
                </InputGroup>
                <div className="flex flex-wrap items-stretch gap-2">
                    <ToggleGroup
                        aria-label={t('modes.label')}
                        className="items-stretch max-sm:w-full"
                        onValueChange={(value) => {
                            if (isMatchMode(value)) change({ mode: value });
                        }}
                        type="single"
                        value={filters.mode}
                        variant="outline"
                    >
                        {MATCH_MODE_OPTIONS.map(({ label, value }) => (
                            <ToggleGroupItem
                                aria-label={t(label)}
                                className="h-auto min-h-8 px-3 max-sm:flex-1 dark:data-[state=on]:bg-accent"
                                key={value}
                                value={value}
                            >
                                {t(label)}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <ScopeSelect
                        leafByKey={leafByKey}
                        onChange={(scope) => {
                            change({ scope });
                        }}
                        scope={filters.scope}
                        structure={structure}
                    />
                    <Select
                        onValueChange={(value) => {
                            change({ kind: isBlockKind(value) ? value : null });
                        }}
                        value={filters.kind ?? EVERYWHERE}
                    >
                        <SelectTrigger
                            aria-label={t('blockKinds.label')}
                            className="max-sm:min-w-36 max-sm:flex-1 sm:w-36"
                            isWrapping
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="start" position="popper">
                            <SelectItem value={EVERYWHERE}>
                                {t('blockKinds.all')}
                            </SelectItem>
                            <SelectSeparator />
                            {Object.values(BlockKind).map((kind) => (
                                <SelectItem key={kind} value={kind}>
                                    {t(BLOCK_KIND_LABELS[kind])}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <div
                className={cn(
                    'flex flex-wrap items-center justify-between gap-2',
                    UNDER_HEADER,
                    hits.length === 0 && '-mb-4',
                )}
                ref={summaryRef}
            >
                <span
                    aria-live="polite"
                    className="text-sm text-muted-foreground tabular-nums"
                >
                    {outcome && outcome.total > 0
                        ? t('results.total', {
                              count: outcome.total,
                              total: format.count(outcome.total),
                          })
                        : null}
                </span>
                {hits.length > 0 ? (
                    <Select
                        onValueChange={(value) => {
                            if (isSearchOrder(value)) change({ order: value });
                        }}
                        value={filters.order}
                    >
                        <SelectTrigger aria-label={t('order.label')}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end" position="popper">
                            {Object.values(SearchOrder).map((order) => (
                                <SelectItem key={order} value={order}>
                                    {t(ORDER_LABELS[order])}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                ) : null}
            </div>
            <SearchState
                isLoading={isLoading}
                isNarrowed={isNarrowed}
                isReady={isReady}
                onReset={({ detail }) => {
                    change({
                        kind: null,
                        mode: MatchMode.Substring,
                        scope: null,
                    });
                    if (detail === 0) inputRef.current?.focus();
                }}
                query={filters.query}
                total={outcome?.total ?? null}
            />
            <ul
                aria-label={t('results.label')}
                className="flex flex-col gap-2 empty:hidden"
                id={listId}
                ref={listRef}
                role="listbox"
            >
                {hits.map((hit, index) => {
                    const scope = hitScope(hit);
                    return (
                        <li
                            className={cn('scroll-mb-4', UNDER_HEADER)}
                            data-hit={hit.blockId}
                            key={hit.blockId}
                            role="presentation"
                        >
                            <ResultCard
                                hit={hit}
                                href={resultHref(
                                    hit,
                                    filters.query,
                                    filters.mode,
                                )}
                                id={optionId(index)}
                                isActive={index === activeIndex}
                                leaf={
                                    scope
                                        ? leafByKey.get(scopeKey(scope))
                                        : undefined
                                }
                                onMouseMove={() => {
                                    if (index !== activeIndex)
                                        setActiveId(hit.blockId);
                                }}
                            />
                        </li>
                    );
                })}
            </ul>
            {outcome && hits.length > 0 ? (
                <TablePager
                    isCompact={isCompact}
                    label={t('results.label')}
                    onChange={({ page, size }) => {
                        change({
                            ...(page !== undefined && { page }),
                            ...(size !== undefined && { size }),
                        });
                    }}
                    page={outcome.page}
                    size={pageSize}
                    total={outcome.total}
                />
            ) : null}
        </div>
    );
}

function showTop(summary: HTMLElement | null): void {
    summary?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
}
