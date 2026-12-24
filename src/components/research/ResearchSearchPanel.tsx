'use client';

import {
    FolderOpenIcon,
    RefreshCwIcon,
    SearchIcon,
    SearchXIcon,
    TriangleAlertIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    type ReactNode,
    useEffect,
    useId,
    useMemo,
    useState,
} from 'react';

import type { ResearchSearchState } from '~/hooks/useResearchSearch';
import type { TimedSearchResult } from '~/lib/book/research/researchSchemas';
import type { ResearchMatches } from '~/lib/book/research/researchSearch';
import type { MatchMode } from '~/lib/book/search/PersianPattern';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { EndedLogin } from '~/components/access/EndedLogin';
import { Persian } from '~/components/book/Persian';
import { MissingArchiveHint } from '~/components/research/MissingArchiveHint';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { MATCH_MODE_OPTIONS } from '~/components/search/matchModes';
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
import { Spinner } from '~/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { LoadStatus } from '~/hooks/useResearchJson';
import {
    isMatchMode,
    researchHref,
} from '~/lib/book/research/researchLocation';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ResearchSearchPanelProps {
    readonly mode: MatchMode;
    readonly onModeChange: (mode: MatchMode) => void;
    readonly onOpen: (href: string) => void;
    readonly onQueryChange: (query: string) => void;
    readonly query: string;
    readonly search: ResearchSearchState;
}

interface FlatHit {
    readonly href: string;
    readonly key: string;
}

export function ResearchSearchPanel({
    mode,
    onModeChange,
    onOpen,
    onQueryChange,
    query,
    search,
}: ResearchSearchPanelProps) {
    const t = useTranslations('research');
    const tSearch = useTranslations('search');
    const format = useFormat();
    const listId = useId();
    const [activeKey, setActiveKey] = useState<null | string>(null);
    const result = query.trim() === '' ? null : search.data;
    const hits = useMemo(
        () => flatten(result?.documents ?? [], query, mode),
        [mode, query, result],
    );
    const activeIndex = Math.max(
        0,
        hits.findIndex((hit) => hit.key === activeKey),
    );
    const optionId = (key: string) => `${listId}-${key}`;
    const active = hits[activeIndex];

    const activeOption = active ? optionId(active.key) : null;

    useEffect(() => {
        if (activeOption === null) return;
        globalThis.document
            .querySelector(`#${CSS.escape(activeOption)}`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [activeOption]);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (hits.length === 0) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            const next = Math.min(
                Math.max(activeIndex + step, 0),
                hits.length - 1,
            );
            setActiveKey(hits[next]?.key ?? null);
        } else if (active && event.key === 'Enter') {
            event.preventDefault();
            onOpen(active.href);
        }
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-col gap-2 p-3 pb-2">
                <InputGroup>
                    <InputGroupInput
                        aria-activedescendant={activeOption ?? undefined}
                        aria-autocomplete="list"
                        aria-controls={listId}
                        aria-expanded={hits.length > 0}
                        aria-label={t('search.label')}
                        dir={typedDirection(query)}
                        enterKeyHint="search"
                        onChange={(event) => {
                            onQueryChange(event.target.value);
                            setActiveKey(null);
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
                        {search.isPending ||
                        search.status === LoadStatus.Loading ? (
                            <Spinner />
                        ) : null}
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
                    className="w-full"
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
                            className="flex-1 dark:data-[state=on]:bg-accent"
                            key={value}
                            value={value}
                        >
                            {tSearch(label)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                {result ? (
                    <p
                        aria-live="polite"
                        className="text-xs text-muted-foreground tabular-nums"
                    >
                        {summaryOf(result, t, format)}
                    </p>
                ) : null}
            </div>
            {stateOf(query, search, result, onQueryChange, t)}
            <div
                aria-label={t('search.results')}
                className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3"
                id={listId}
                role="listbox"
            >
                {(result?.documents ?? []).map((group) => (
                    <div
                        aria-label={group.title}
                        className="flex flex-col gap-1.5"
                        key={group.id}
                        role="group"
                    >
                        <div className="flex items-center gap-2 px-1 pt-1">
                            <Persian className="min-w-0 flex-1 truncate text-sm font-medium">
                                {group.title}
                            </Persian>
                            <Badge className="tabular-nums" variant="secondary">
                                {format.count(group.matchCount)}
                            </Badge>
                        </div>
                        {group.hits.map((hit) => {
                            const key = hitKey(group.id, hit.line);
                            const isActive = key === active?.key;
                            return (
                                <Item
                                    aria-selected={isActive}
                                    asChild
                                    className="group gap-1 bg-card [contain-intrinsic-block-size:auto_5rem] [content-visibility:auto] aria-selected:border-ring/60 aria-selected:bg-accent/40"
                                    id={optionId(key)}
                                    key={key}
                                    onMouseMove={() => {
                                        if (!isActive) setActiveKey(key);
                                    }}
                                    role="option"
                                    size="sm"
                                    variant="outline"
                                >
                                    <Link
                                        href={researchHref({
                                            doc: group.id,
                                            line: hit.line,
                                            mode,
                                            query,
                                        })}
                                        tabIndex={-1}
                                    >
                                        <ItemHeader className="text-xs text-muted-foreground tabular-nums">
                                            {t('search.line', {
                                                line: format.count(hit.line),
                                            })}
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
                        })}
                        {group.matchCount > group.hits.length ? (
                            <p className="px-1 text-xs text-muted-foreground">
                                {t('search.more', {
                                    count: format.count(
                                        group.matchCount - group.hits.length,
                                    ),
                                })}
                            </p>
                        ) : null}
                    </div>
                ))}
            </div>
        </div>
    );
}

function flatten(
    documents: readonly ResearchMatches[],
    query: string,
    mode: MatchMode,
): FlatHit[] {
    return documents.flatMap((group) =>
        group.hits.map((hit) => ({
            href: researchHref({ doc: group.id, line: hit.line, mode, query }),
            key: hitKey(group.id, hit.line),
        })),
    );
}

function hitKey(id: string, line: number): string {
    return `${id.replaceAll('/', '-')}-${String(line)}`;
}

function message(
    icon: ReactNode,
    title: string,
    description: ReactNode,
    action?: ReactNode,
): ReactNode {
    return (
        <Empty className="border-0 p-6">
            <EmptyHeader>
                <EmptyMedia variant="icon">{icon}</EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
            {action ? <EmptyContent>{action}</EmptyContent> : null}
        </Empty>
    );
}

function stateOf(
    query: string,
    search: ResearchSearchState,
    result: ResearchSearchState['data'],
    onQueryChange: (query: string) => void,
    t: Translator<'research'>,
): ReactNode {
    if (query.trim() === '') {
        return message(
            <SearchIcon />,
            t('search.start'),
            t('search.startHint'),
        );
    }
    if (search.status === LoadStatus.Missing) {
        return message(
            <FolderOpenIcon />,
            t('archive.missing'),
            <MissingArchiveHint />,
        );
    }
    if (search.status === LoadStatus.Failed) {
        return message(
            <TriangleAlertIcon />,
            t('search.failed'),
            search.isSignedOut ? <EndedLogin /> : t('archive.failedHint'),
            <Button onClick={search.reload} size="sm" variant="outline">
                <RefreshCwIcon />
                {t('archive.tryAgain')}
            </Button>,
        );
    }
    if (
        result?.documents.length === 0 &&
        !search.isPending &&
        search.status === LoadStatus.Ready
    ) {
        return message(
            <SearchXIcon />,
            t('search.noMatches'),
            t('search.noMatchesHint'),
            <Button
                onClick={() => {
                    onQueryChange('');
                }}
                size="sm"
                variant="outline"
            >
                {t('search.clear')}
            </Button>,
        );
    }
    return null;
}

function summaryOf(
    result: TimedSearchResult,
    t: Translator<'research'>,
    format: LocaleFormat,
): string {
    const summary = t('search.summary', {
        documentCount: result.documents.length,
        documents: format.count(result.documents.length),
        elapsed: format.number(result.elapsedMs),
        matchCount: result.matchCount,
        matches: format.count(result.matchCount),
    });
    return result.isComplete ? summary : t('search.stoppedEarly', { summary });
}
