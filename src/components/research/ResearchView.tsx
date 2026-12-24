'use client';

import { BookOpenTextIcon, SearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import {
    DOCUMENTS_SCOPE,
    ResearchDocuments,
} from '~/components/research/ResearchDocuments';
import { RESEARCH_KIND_LABELS } from '~/components/research/researchKindLabels';
import { ResearchReader } from '~/components/research/ResearchReader';
import { ResearchSearchPanel } from '~/components/research/ResearchSearchPanel';
import { ResearchTree } from '~/components/research/ResearchTree';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useResearchIndex } from '~/hooks/useResearchIndex';
import {
    type SettledSearch,
    useResearchSearch,
} from '~/hooks/useResearchSearch';
import { findIndexEntry } from '~/lib/book/research/researchBrowse';
import {
    parseResearchLocation,
    researchHref,
} from '~/lib/book/research/researchLocation';
import { useRouter } from '~/lib/i18n/navigation';
import { carryTableView } from '~/lib/table/tableView';

enum Panel {
    Browse = 'browse',
    Search = 'search',
}

const PANELS: ReadonlySet<string> = new Set(Object.values(Panel));

export function ResearchView() {
    const t = useTranslations('research');
    const params = useSearchParams();
    const router = useRouter();
    const location = useMemo(() => parseResearchLocation(params), [params]);
    const index = useResearchIndex();
    const [panel, setPanel] = useState(
        location.query ? Panel.Search : Panel.Browse,
    );
    const [query, setQuery] = useState(location.query);
    const [mode, setMode] = useState(location.mode);
    const search = useResearchSearch(query, mode);
    const written = useRef<SettledSearch>({
        mode: location.mode,
        query: location.query,
    });

    useEffect(() => {
        if (isSameSearch(location, written.current)) return;
        written.current = { mode: location.mode, query: location.query };
        setQuery(location.query);
        setMode(location.mode);
    }, [location]);

    const writeSearch = useEffectEvent((next: SettledSearch) => {
        if (isSameSearch(next, written.current)) return;
        written.current = next;
        router.replace(
            carryTableView(
                researchHref({ ...location, ...next }),
                DOCUMENTS_SCOPE,
                params,
            ),
            { scroll: false },
        );
    });

    useEffect(() => {
        writeSearch(search.settled);
    }, [search.settled]);
    const entry =
        index.data && location.doc
            ? findIndexEntry(index.data, location.doc)
            : null;
    const kindLabel = entry ? t(RESEARCH_KIND_LABELS[entry.kind]) : null;
    const highlight = useMemo(
        () =>
            location.query
                ? { mode: location.mode, query: location.query }
                : null,
        [location.mode, location.query],
    );
    const target = useMemo(
        () => ({ heading: location.heading, line: location.line }),
        [location.heading, location.line],
    );

    return (
        <div className="flex h-[calc(100svh-var(--header-height))] flex-col overflow-hidden bg-background md:h-[calc(100svh-var(--header-height)-1rem)] md:flex-row md:rounded-b-xl">
            <aside
                aria-label={t('archive.label')}
                className="flex max-h-[45svh] min-h-0 w-full shrink-0 flex-col border-b md:max-h-none md:w-80 md:border-e md:border-b-0"
            >
                <Tabs
                    className="flex min-h-0 flex-1 flex-col gap-0"
                    onValueChange={(value) => {
                        if (isPanel(value)) setPanel(value);
                    }}
                    value={panel}
                >
                    <div className="px-3 pt-3">
                        <TabsList className="w-full">
                            <TabsTrigger value={Panel.Browse}>
                                <BookOpenTextIcon />
                                {t('tabs.browse')}
                            </TabsTrigger>
                            <TabsTrigger value={Panel.Search}>
                                <SearchIcon />
                                {t('tabs.search')}
                            </TabsTrigger>
                        </TabsList>
                    </div>
                    <TabsContent
                        className="flex min-h-0 flex-col data-[state=inactive]:hidden"
                        forceMount
                        value={Panel.Browse}
                    >
                        <ResearchTree
                            index={index.data}
                            isSignedOut={index.isSignedOut}
                            onRetry={index.reload}
                            selectedId={location.doc}
                            status={index.status}
                        />
                    </TabsContent>
                    <TabsContent
                        className="flex min-h-0 flex-col data-[state=inactive]:hidden"
                        forceMount
                        value={Panel.Search}
                    >
                        <ResearchSearchPanel
                            mode={mode}
                            onModeChange={setMode}
                            onOpen={(href) => {
                                router.push(href);
                            }}
                            onQueryChange={setQuery}
                            query={query}
                            search={search}
                        />
                    </TabsContent>
                </Tabs>
            </aside>
            <section
                aria-label={t('reader.label')}
                className="flex min-h-0 min-w-0 flex-1 flex-col"
            >
                {location.doc === null && index.data ? (
                    <ResearchDocuments index={index.data} />
                ) : (
                    <ResearchReader
                        highlight={highlight}
                        id={location.doc}
                        kindLabel={kindLabel}
                        onNavigate={(line) => {
                            router.replace(
                                researchHref({
                                    ...location,
                                    heading: null,
                                    line,
                                }),
                                {
                                    scroll: false,
                                },
                            );
                        }}
                        target={target}
                        words={entry?.words ?? null}
                    />
                )}
            </section>
        </div>
    );
}

function isPanel(value: string): value is Panel {
    return PANELS.has(value);
}

function isSameSearch(first: SettledSearch, second: SettledSearch): boolean {
    return first.query === second.query && first.mode === second.mode;
}
