'use client';

import { cn } from 'cn';
import { ChevronDownIcon, SearchIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    type ReactNode,
    useId,
    useRef,
    useState,
} from 'react';

import type { ResearchSearchState } from '~/hooks/useResearchSearch';
import type {
    ResearchHit,
    ResearchMatches,
    ResearchSearchResult,
} from '~/lib/book/research/researchSearch';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { Persian } from '~/components/book/Persian';
import {
    ListPlace,
    useListHref,
} from '~/components/research/ResearchDocuments';
import {
    MissingArchive,
    ResearchFailure,
    ResearchMessage,
} from '~/components/research/ResearchMessage';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { MATCH_MODE_OPTIONS } from '~/components/search/matchModes';
import { snippetDirection } from '~/components/search/snippetDirection';
import { typedDirection } from '~/components/search/typedDirection';
import { NothingFound } from '~/components/state/NothingFound';
import { Button } from '~/components/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { Item, ItemContent, ItemHeader } from '~/components/ui/item';
import { Skeleton } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { useKeptPlace } from '~/hooks/useKeptPlace';
import { LoadState } from '~/hooks/useLoaded';
import { useMoreLines } from '~/hooks/useMoreLines';
import { researchHref } from '~/lib/book/research/researchLocation';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { isMatchMode, LONGEST_QUERY } from '~/lib/book/search/searchQuery';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';
import { KeptPlace } from '~/lib/scroll/keptPlace';

export interface ResearchSearchPanelProps {
    readonly mode: MatchMode;
    readonly onModeChange: (mode: MatchMode) => void;
    readonly onOpen: (href: string) => void;
    readonly onQueryChange: (query: string) => void;
    readonly opened: null | OpenedHit;
    readonly place: ListPlace;
    readonly query: string;
    readonly search: ResearchSearchState;
}

interface OpenedHit {
    readonly doc: string;
    readonly line: null | number;
}

interface OptionLook {
    readonly className: string;
    readonly 'data-hit': string;
    readonly id: string;
    readonly isActive: boolean;
    readonly onMouseMove: () => void;
}

interface ResultGroup {
    readonly group: ResearchMatches;
    readonly hits: readonly ResearchHit[];
    readonly left: number;
    readonly options: readonly ResultOption[];
    readonly title: ResultOption;
}

interface ResultOption {
    readonly href: null | string;
    readonly key: string;
    readonly run: () => void;
}

const SKELETON_GROUPS = [3, 2, 3];
const ACTIVE =
    'aria-selected:border-ring/60 aria-selected:bg-accent/40 pointer-coarse:min-h-11';

export function ResearchSearchPanel({
    mode,
    onModeChange,
    onOpen,
    onQueryChange,
    opened,
    place,
    query,
    search,
}: ResearchSearchPanelProps) {
    const t = useTranslations('research');
    const tSearch = useTranslations('search');
    const format = useFormat();
    const hrefWith = useListHref();
    const listId = useId();
    const scroller = useRef<HTMLDivElement>(null);
    const more = useMoreLines(search.settled);
    const [chosenKey, setChosenKey] = useState<null | string>(null);
    const isTyped = query.trim() !== '';
    const isLoading =
        isTyped && (search.isPending || search.state === LoadState.Loading);
    const result =
        isTyped && !isLoading && search.state === LoadState.Ready
            ? search.value
            : null;

    const hrefTo = (doc: string, line?: number) =>
        hrefWith(
            researchHref({ doc, ...(line && { line }), ...search.settled }),
        );
    const optionTo = (key: string, href: string): ResultOption => ({
        href,
        key,
        run: () => {
            onOpen(href);
        },
    });
    const groups = (result?.documents ?? []).map((group): ResultGroup => {
        const hits = more.hitsOf(group);
        const left = group.lineCount - hits.length;
        const title = optionTo(group.id, hrefTo(group.id, hits[0]?.line));
        const lines = hits.map(({ line }) =>
            optionTo(hitKey(group.id, line), hrefTo(group.id, line)),
        );
        const showMore = {
            href: null,
            key: `${group.id}:more`,
            run: () => {
                more.load(group);
            },
        };
        return {
            group,
            hits,
            left,
            options: [title, ...lines, ...(left > 0 ? [showMore] : [])],
            title,
        };
    });
    const openedKey = opened?.line ? hitKey(opened.doc, opened.line) : null;
    const options = groups.flatMap((one) => one.options);
    const activeIndex = Math.max(
        0,
        options.findIndex(({ key }) => key === (chosenKey ?? openedKey)),
    );
    const activeKey = options[activeIndex]?.key ?? null;
    const optionId = (key: string) => `${listId}-${key}`;

    useKeptPlace({
        attribute: 'data-hit',
        content:
            result && place === ListPlace.Page
                ? `${search.settled.mode}:${search.settled.query}`
                : null,
        name: KeptPlace.ResearchSearch,
        scroller,
    });
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (options.length === 0) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            const next = Math.min(
                Math.max(activeIndex + step, 0),
                options.length - 1,
            );
            const key = options[next]?.key;
            if (key === undefined) return;
            setChosenKey(key);
            scroller.current
                ?.querySelector(`[data-hit="${CSS.escape(key)}"]`)
                ?.scrollIntoView({ block: 'nearest' });
        } else if (event.key === 'Enter') {
            event.preventDefault();
            options[activeIndex]?.run();
        }
    };
    const look = (key: string): OptionLook => ({
        className: ACTIVE,
        'data-hit': key,
        id: optionId(key),
        isActive: key === activeKey,
        onMouseMove: () => {
            if (key !== activeKey) setChosenKey(key);
        },
    });

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex w-full max-w-4xl flex-col gap-2 px-(--card-spacing) py-3">
                <InputGroup>
                    <InputGroupInput
                        aria-activedescendant={
                            activeKey === null ? undefined : optionId(activeKey)
                        }
                        aria-autocomplete="list"
                        aria-controls={listId}
                        aria-expanded={options.length > 0}
                        aria-label={t('search.label')}
                        dir={typedDirection(query)}
                        enterKeyHint="search"
                        maxLength={LONGEST_QUERY}
                        onChange={(event) => {
                            onQueryChange(event.target.value);
                            setChosenKey(null);
                        }}
                        onKeyDown={onKeyDown}
                        placeholder={t('search.placeholder')}
                        role="combobox"
                        type="text"
                        value={query}
                    />
                    <InputGroupAddon>
                        <SearchIcon />
                    </InputGroupAddon>
                    <InputGroupAddon align="inline-end">
                        {isLoading ? <Spinner /> : null}
                        {query ? (
                            <InputGroupButton
                                aria-label={t('search.clear')}
                                onClick={() => {
                                    onQueryChange('');
                                }}
                                size="icon-xs"
                            >
                                <XIcon />
                            </InputGroupButton>
                        ) : null}
                    </InputGroupAddon>
                </InputGroup>
                <ToggleGroup
                    aria-label={tSearch('modes.label')}
                    className={cn(
                        'w-full',
                        place === ListPlace.Page && 'sm:w-fit',
                    )}
                    onValueChange={(value) => {
                        if (isMatchMode(value)) onModeChange(value);
                    }}
                    size="sm"
                    type="single"
                    value={mode}
                    variant="outline"
                >
                    {MATCH_MODE_OPTIONS.map(({ label, value }) => (
                        <ToggleGroupItem
                            aria-label={tSearch(label)}
                            className={cn(
                                'flex-1 px-3 dark:data-[state=on]:bg-accent',
                                place === ListPlace.Page && 'sm:flex-none',
                            )}
                            key={value}
                            value={value}
                        >
                            {tSearch(label)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <div aria-live="polite" className="empty:hidden">
                    {result && result.matchCount > 0 ? (
                        <p className="text-xs text-muted-foreground tabular-nums">
                            {summaryOf(result, t, format)}
                        </p>
                    ) : null}
                </div>
                {result && !result.isComplete ? (
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {t('search.partial')}
                        <Button
                            onClick={search.reload}
                            size="sm"
                            variant="outline"
                        >
                            {t('search.again')}
                        </Button>
                    </p>
                ) : null}
            </div>
            {isLoading ? (
                <LoadingResults />
            ) : (
                stateOf({ mode, onQueryChange, query, result, search, t })
            )}
            {groups.length > 0 ? (
                <div
                    className="min-h-0 flex-1 overflow-y-auto border-t"
                    ref={scroller}
                >
                    <div
                        aria-label={t('search.results')}
                        className="flex w-full max-w-4xl flex-col gap-6 px-(--card-spacing) py-4"
                        id={listId}
                        role="listbox"
                    >
                        {groups.map(({ group, hits, left, title }) => (
                            <div
                                aria-label={group.title}
                                className="flex flex-col gap-2"
                                key={group.id}
                                role="group"
                            >
                                <TitleOption
                                    group={group}
                                    href={title.href ?? ''}
                                    look={look(group.id)}
                                />
                                {hits.map((hit) => (
                                    <HitOption
                                        hit={hit}
                                        href={hrefTo(group.id, hit.line)}
                                        key={hit.line}
                                        look={look(hitKey(group.id, hit.line))}
                                    />
                                ))}
                                {left > 0 ? (
                                    <MoreOption
                                        isLoading={more.loadingId === group.id}
                                        left={left}
                                        look={look(`${group.id}:more`)}
                                        onMore={() => {
                                            more.load(group);
                                        }}
                                    />
                                ) : null}
                            </div>
                        ))}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function hitKey(doc: string, line: number): string {
    return `${doc}:${String(line)}`;
}

function HitOption({
    hit,
    href,
    look: { isActive, ...look },
}: Readonly<{ hit: ResearchHit; href: string; look: OptionLook }>) {
    const t = useTranslations('research.search');
    const format = useFormat();
    return (
        <Item
            asChild
            size="sm"
            variant="outline"
            {...look}
            aria-selected={isActive}
            className={cn('gap-1 bg-card', look.className)}
            role="option"
        >
            <Link dir={snippetDirection(hit.snippet)} href={href} tabIndex={-1}>
                <ItemHeader className="text-xs text-muted-foreground tabular-nums">
                    <bdi>{t('line', { line: format.count(hit.line) })}</bdi>
                </ItemHeader>
                <ItemContent>
                    <HighlightedSnippet
                        className="text-sm/6"
                        segments={hit.snippet}
                    />
                </ItemContent>
            </Link>
        </Item>
    );
}

function LoadingResults() {
    const t = useTranslations('research.search');
    return (
        <div
            aria-busy="true"
            aria-label={t('searching')}
            className="min-h-0 flex-1 overflow-hidden border-t"
            role="status"
        >
            <div className="flex max-w-4xl flex-col gap-6 px-(--card-spacing) py-4">
                {SKELETON_GROUPS.map((lines, group) => (
                    <div
                        className="flex flex-col gap-2"
                        dir="rtl"
                        key={String(group)}
                    >
                        <Skeleton className="h-6 w-2/5" />
                        {Array.from({ length: lines }, (_, line) => (
                            <Skeleton
                                className="h-20 w-full rounded-lg"
                                key={line}
                            />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

function MoreOption({
    isLoading,
    left,
    look: { isActive, ...look },
    onMore,
}: Readonly<{
    isLoading: boolean;
    left: number;
    look: OptionLook;
    onMore: () => void;
}>) {
    const t = useTranslations('research.search');
    const format = useFormat();
    return (
        <Button
            {...look}
            aria-busy={isLoading}
            aria-selected={isActive}
            className={cn('w-fit self-end rtl:self-start', look.className)}
            onClick={onMore}
            role="option"
            size="sm"
            tabIndex={-1}
            variant="outline"
        >
            {isLoading ? <Spinner /> : <ChevronDownIcon />}
            {t('more', { count: left, lines: format.count(left) })}
        </Button>
    );
}

function stateOf({
    mode,
    onQueryChange,
    query,
    result,
    search,
    t,
}: Readonly<{
    mode: MatchMode;
    onQueryChange: (query: string) => void;
    query: string;
    result: null | ResearchSearchResult;
    search: ResearchSearchState;
    t: Translator<'research'>;
}>): ReactNode {
    if (query.trim() === '') {
        return (
            <ResearchMessage
                description={t('search.startHint')}
                icon={<SearchIcon />}
                title={t('search.start')}
            />
        );
    }
    if (search.state === LoadState.Missing) return <MissingArchive />;
    if (search.state === LoadState.Failed) {
        return (
            <ResearchFailure
                failure={search.failure}
                onRetry={search.reload}
                title={t('search.failed')}
            />
        );
    }
    if (result?.documents.length !== 0) return null;
    return (
        <NothingFound
            action={
                <Button
                    onClick={() => {
                        onQueryChange('');
                    }}
                    size="sm"
                    variant="outline"
                >
                    {t('search.clear')}
                </Button>
            }
            hint={t(
                mode === MatchMode.Substring
                    ? 'search.noMatchesHint'
                    : 'search.noMatchesHintMode',
            )}
        />
    );
}

function summaryOf(
    result: ResearchSearchResult,
    t: Translator<'research'>,
    format: LocaleFormat,
): string {
    return t('search.summary', {
        documentCount: result.documents.length,
        documents: format.count(result.documents.length),
        matchCount: result.matchCount,
        matches: format.count(result.matchCount),
    });
}

function TitleOption({
    group,
    href,
    look: { isActive, ...look },
}: Readonly<{ group: ResearchMatches; href: string; look: OptionLook }>) {
    const t = useTranslations('research.search');
    const format = useFormat();
    return (
        <Link
            {...look}
            aria-selected={isActive}
            className={cn(
                'flex flex-wrap content-center items-baseline gap-x-3 gap-y-0.5 rounded-md border border-transparent p-1 hover:underline',
                look.className,
            )}
            dir="rtl"
            href={href}
            role="option"
            tabIndex={-1}
        >
            <Persian className="min-w-0 text-sm font-semibold wrap-anywhere">
                {group.title}
            </Persian>
            <bdi className="text-xs text-muted-foreground tabular-nums">
                {t('matches', {
                    count: group.matchCount,
                    matches: format.count(group.matchCount),
                })}
            </bdi>
        </Link>
    );
}
