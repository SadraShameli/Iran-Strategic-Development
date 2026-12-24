'use client';

import {
    NotebookTextIcon,
    SearchIcon,
    SearchXIcon,
    SparklesIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { SearchResult } from '~/lib/book/search/BookSearch';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

import { Persian } from '~/components/book/Persian';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { MATCH_MODE_OPTIONS } from '~/components/search/matchModes';
import {
    hitScope,
    isBlockKind,
    isMatchMode,
    parseScopeValue,
    resultHref,
    scopeValue,
    type SearchFilters,
} from '~/components/search/searchLocation';
import { typedDirection } from '~/components/search/typedDirection';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { Item, ItemContent, ItemHeader } from '~/components/ui/item';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import { Spinner } from '~/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import {
    bookGroups,
    type BookLeaf,
    bookLeaves,
    type BookNode,
    type BookScope,
    leafEntry,
    leafKey,
    leafScope,
    scopeKey,
} from '~/lib/book/editing/bookStructure';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, EntryKind } from '~/lib/book/snapshot';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

const BLOCK_KIND_LABELS: Readonly<Record<BlockKind, MessageKey<'search'>>> = {
    [BlockKind.Code]: 'blockKinds.code',
    [BlockKind.Heading]: 'blockKinds.heading',
    [BlockKind.ListItem]: 'blockKinds.listItem',
    [BlockKind.Paragraph]: 'blockKinds.paragraph',
    [BlockKind.Quote]: 'blockKinds.quote',
    [BlockKind.TableRow]: 'blockKinds.tableRow',
};

const SCOPE_LABELS: Readonly<Record<BookScope['kind'], MessageKey<'search'>>> =
    {
        [EntryKind.Chapter]: 'scope.chapter',
        [EntryKind.Note]: 'scope.note',
    };

const EVERYWHERE = 'all';

export interface SearchResultsProps {
    readonly filters: SearchFilters;
    readonly isPending: boolean;
    readonly isReady: boolean;
    readonly onFiltersChange: (filters: SearchFilters) => void;
    readonly onOpen: (href: string) => void;
    readonly onShowMore: () => void;
    readonly outcome: null | SearchResult;
    readonly structure: readonly BookNode[];
}

export function SearchResults({
    filters,
    isPending,
    isReady,
    onFiltersChange,
    onOpen,
    onShowMore,
    outcome,
    structure,
}: SearchResultsProps) {
    const t = useTranslations('search');
    const format = useFormat();
    const listId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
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
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        listRef.current?.children
            .item(activeIndex)
            ?.scrollIntoView({ block: 'nearest' });
    }, [activeIndex]);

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
        } else if (event.key === 'Enter') {
            const hit = hits[activeIndex];
            if (!hit) return;
            event.preventDefault();
            onOpen(resultHref(hit, filters.query, filters.mode));
        }
    };

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 lg:p-6">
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
                        onChange={(event) => {
                            onFiltersChange({
                                ...filters,
                                query: event.target.value,
                            });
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
                            <InputGroupButton
                                aria-label={t('results.clear')}
                                onClick={() => {
                                    onFiltersChange({ ...filters, query: '' });
                                    inputRef.current?.focus();
                                }}
                                size="icon-xs"
                            >
                                <XIcon />
                            </InputGroupButton>
                        ) : null}
                    </InputGroupAddon>
                </InputGroup>
                <div className="flex flex-wrap items-center gap-2">
                    <ToggleGroup
                        aria-label={t('modes.label')}
                        className="max-sm:w-full"
                        onValueChange={(value) => {
                            if (isMatchMode(value))
                                onFiltersChange({ ...filters, mode: value });
                        }}
                        size="sm"
                        type="single"
                        value={filters.mode}
                        variant="outline"
                    >
                        {MATCH_MODE_OPTIONS.map(({ label, value }) => (
                            <ToggleGroupItem
                                aria-label={t(label)}
                                className="px-3 max-sm:flex-1 dark:data-[state=on]:bg-accent"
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
                            onFiltersChange({ ...filters, scope });
                        }}
                        scope={filters.scope}
                        structure={structure}
                    />
                    <Select
                        onValueChange={(value) => {
                            onFiltersChange({
                                ...filters,
                                kind: isBlockKind(value) ? value : null,
                            });
                        }}
                        value={filters.kind ?? EVERYWHERE}
                    >
                        <SelectTrigger
                            aria-label={t('blockKinds.label')}
                            className="w-36"
                            size="sm"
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
                    <span
                        aria-live="polite"
                        className="ms-auto text-sm text-muted-foreground tabular-nums"
                    >
                        {summaryOf(outcome, hits.length, t, format)}
                    </span>
                </div>
            </div>
            {stateOf(filters.query, isReady, outcome, isNarrowed, t, () => {
                onFiltersChange({
                    ...filters,
                    kind: null,
                    mode: MatchMode.Substring,
                    scope: null,
                });
            })}
            <ul
                aria-label={t('results.label')}
                className="flex flex-col gap-2"
                id={listId}
                ref={listRef}
                role="listbox"
            >
                {hits.map((hit, index) => {
                    const scope = hitScope(hit);
                    const leaf = scope ? leafByKey.get(scopeKey(scope)) : null;
                    return (
                        <li
                            aria-selected={index === activeIndex}
                            className="group [contain-intrinsic-block-size:auto_6rem] [content-visibility:auto]"
                            id={optionId(index)}
                            key={hit.blockId}
                            onMouseMove={() => {
                                if (index !== activeIndex)
                                    setActiveId(hit.blockId);
                            }}
                            role="option"
                        >
                            <Item
                                asChild
                                className="gap-1.5 bg-card group-aria-selected:border-ring/60 group-aria-selected:bg-accent/40"
                                size="sm"
                                variant="outline"
                            >
                                <Link
                                    href={resultHref(
                                        hit,
                                        filters.query,
                                        filters.mode,
                                    )}
                                    tabIndex={-1}
                                >
                                    <ItemHeader className="text-xs text-muted-foreground">
                                        <span className="flex min-w-0 items-center gap-2">
                                            {leaf ? (
                                                <Persian className="truncate font-medium text-foreground">
                                                    {leafEntry(leaf).label}
                                                </Persian>
                                            ) : null}
                                        </span>
                                        <Badge variant="secondary">
                                            {t(BLOCK_KIND_LABELS[hit.kind])}
                                        </Badge>
                                    </ItemHeader>
                                    <ItemContent>
                                        <HighlightedSnippet
                                            className="text-[0.9375rem]"
                                            segments={hit.snippet}
                                        />
                                    </ItemContent>
                                </Link>
                            </Item>
                        </li>
                    );
                })}
            </ul>
            {outcome && hits.length < outcome.total ? (
                <Button
                    className="self-center"
                    onClick={onShowMore}
                    variant="outline"
                >
                    {t('results.showMore')}
                </Button>
            ) : null}
        </div>
    );
}

function LeafLabel({ leaf }: Readonly<{ leaf: BookLeaf }>) {
    const t = useTranslations('search');
    const format = useFormat();
    const entry = leafEntry(leaf);
    return (
        <>
            {leaf.kind === EntryKind.Note ? (
                <NotebookTextIcon aria-label={t('note')} />
            ) : (
                <span className="min-w-4 shrink-0 text-muted-foreground tabular-nums">
                    {format.number(entry.number)}
                </span>
            )}
            <Persian className="min-w-0 truncate">
                {entry.title || entry.label}
            </Persian>
        </>
    );
}

function ScopeSelect({
    leafByKey,
    onChange,
    scope,
    structure,
}: Readonly<{
    leafByKey: ReadonlyMap<string, BookLeaf>;
    onChange: (scope: SearchFilters['scope']) => void;
    scope: SearchFilters['scope'];
    structure: readonly BookNode[];
}>) {
    const t = useTranslations('search');
    const format = useFormat();
    const current = scope ? leafByKey.get(scopeKey(scope)) : undefined;
    return (
        <Select
            onValueChange={(value) => {
                onChange(parseScopeValue(value));
            }}
            value={scope ? scopeValue(scope) : EVERYWHERE}
        >
            <SelectTrigger
                aria-label={t('scope.label')}
                className="w-60 *:data-[slot=select-value]:min-w-0 max-sm:min-w-0 max-sm:flex-1"
                size="sm"
            >
                <SelectValue>
                    {current ? (
                        <LeafLabel leaf={current} />
                    ) : scope ? (
                        t(SCOPE_LABELS[scope.kind], {
                            number: format.number(scope.number),
                        })
                    ) : (
                        t('scope.everywhere')
                    )}
                </SelectValue>
            </SelectTrigger>
            <SelectContent
                align="start"
                className="max-h-[min(24rem,var(--radix-select-content-available-height))] w-80"
                position="popper"
            >
                <SelectItem value={EVERYWHERE}>
                    {t('scope.everywhere')}
                </SelectItem>
                {bookGroups(structure).map((group) => {
                    const written = group.leaves.filter(
                        (leaf) => !leafEntry(leaf).planned,
                    );
                    return written.length > 0 ? (
                        <SelectGroup key={group.key}>
                            <SelectSeparator />
                            {group.part ? (
                                <SelectLabel>
                                    <Persian>
                                        {group.part.label}: {group.part.title}
                                    </Persian>
                                </SelectLabel>
                            ) : null}
                            {written.map((leaf) => (
                                <SelectItem
                                    className="[&>span:last-child]:min-w-0"
                                    key={leafKey(leaf)}
                                    value={scopeValue(leafScope(leaf))}
                                >
                                    <LeafLabel leaf={leaf} />
                                </SelectItem>
                            ))}
                        </SelectGroup>
                    ) : null;
                })}
            </SelectContent>
        </Select>
    );
}

function stateOf(
    query: string,
    isReady: boolean,
    outcome: null | SearchResult,
    isNarrowed: boolean,
    t: Translator<'search'>,
    onReset: () => void,
) {
    if (!isReady) {
        return (
            <Empty className="border border-dashed">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <SearchXIcon />
                    </EmptyMedia>
                    <EmptyTitle>{t('results.unavailable')}</EmptyTitle>
                    <EmptyDescription>{t('unavailableHint')}</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }
    if (query.trim() === '') {
        return (
            <Empty className="border border-dashed">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <SparklesIcon />
                    </EmptyMedia>
                    <EmptyTitle>{t('results.start')}</EmptyTitle>
                    <EmptyDescription>
                        {t('results.startHint')}
                    </EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }
    if (outcome?.total === 0) {
        return (
            <Empty className="border border-dashed">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <SearchXIcon />
                    </EmptyMedia>
                    <EmptyTitle>
                        {t.rich('noMatches', {
                            query: (chunks) => <bdi>{chunks}</bdi>,
                            text: query.trim(),
                        })}
                    </EmptyTitle>
                    <EmptyDescription>
                        {t(
                            isNarrowed
                                ? 'results.noMatchesNarrowed'
                                : 'results.noMatchesHint',
                        )}
                    </EmptyDescription>
                </EmptyHeader>
                {isNarrowed ? (
                    <EmptyContent>
                        <Button onClick={onReset} size="sm" variant="outline">
                            {t('results.reset')}
                        </Button>
                    </EmptyContent>
                ) : null}
            </Empty>
        );
    }
    return null;
}

function summaryOf(
    outcome: null | SearchResult,
    shown: number,
    t: Translator<'search'>,
    format: LocaleFormat,
): string {
    if (!outcome || outcome.total === 0) return '';
    const total = format.count(outcome.total);
    return shown < outcome.total
        ? t('results.showing', { shown: format.count(shown), total })
        : t('results.total', { count: outcome.total, total });
}
