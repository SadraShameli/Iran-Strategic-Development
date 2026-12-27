'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import { usePublishOpenDocument } from '~/components/dashboard/OpenDocument';
import { documentView } from '~/components/research/documentView';
import {
    ResearchBrowser,
    ResearchPanel,
} from '~/components/research/ResearchBrowser';
import {
    ListPlace,
    useDocumentList,
    useListHref,
} from '~/components/research/ResearchDocuments';
import { MissingArchive } from '~/components/research/ResearchMessage';
import { ResearchReader } from '~/components/research/ResearchReader';
import { useAhead } from '~/hooks/useAhead';
import { useElementWidthInRem } from '~/hooks/useElementWidth';
import { useIntent } from '~/hooks/useIntent';
import { LoadState } from '~/hooks/useLoaded';
import { researchDocuments } from '~/hooks/useResearchDocument';
import { useResearchIndex } from '~/hooks/useResearchIndex';
import {
    type SettledSearch,
    useResearchSearch,
} from '~/hooks/useResearchSearch';
import { neighboursOf } from '~/lib/book/research/researchBrowse';
import {
    parseResearchLocation,
    researchHref,
    type ResearchLocation,
} from '~/lib/book/research/researchLocation';
import { replaceAddress } from '~/lib/history/historyEntry';
import { localizedPath } from '~/lib/i18n/localePath';
import { useRouter } from '~/lib/i18n/navigation';
import { KeptPlace } from '~/lib/scroll/keptPlace';

const TEXT_AND_CONTENTS_REM = 50;
const ALL_COLUMNS_REM = 70;

export function ResearchView() {
    const t = useTranslations('research');
    const locale = useLocale();
    const params = useSearchParams();
    const router = useRouter();
    const location = useMemo(() => parseResearchLocation(params), [params]);
    const hrefWith = useListHref();
    const index = useResearchIndex();
    const [measure, width] = useElementWidthInRem();
    const [panel, setPanel] = useState(panelFor(location));
    const [query, setQuery] = useState(location.query);
    const [mode, setMode] = useState(location.mode);
    const search = useResearchSearch(query, mode);
    useAhead(documentView);
    const written = useRef<SettledSearch>({
        mode: location.mode,
        query: location.query,
    });
    const list = useDocumentList(
        index.state === LoadState.Ready ? index.value : null,
        location.doc,
    );

    const addressWith = (next: Partial<ResearchLocation>): string =>
        localizedPath(hrefWith(researchHref({ ...location, ...next })), locale);
    const writeSearch = useEffectEvent((next: SettledSearch) => {
        if (isSameSearch(next, written.current)) return;
        written.current = next;
        replaceAddress(addressWith(next), {
            forget: KeptPlace.ResearchSearch,
        });
    });
    useEffect(() => {
        writeSearch(search.settled);
    }, [search.settled]);

    useEffect(() => {
        if (isSameSearch(location, written.current)) return;
        written.current = { mode: location.mode, query: location.query };
        setQuery(location.query);
        setMode(location.mode);
        setPanel(panelFor(location));
    }, [location]);

    const { doc } = location;
    const entry = list.documents.find(({ id }) => id === doc) ?? null;
    usePublishOpenDocument(entry?.title ?? null);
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
    const neighbours = useMemo(() => {
        if (doc === null) return null;
        const isListed = list.ordered.some(({ id }) => id === doc);
        return neighboursOf(isListed ? list.ordered : list.documents, doc);
    }, [doc, list.documents, list.ordered]);

    const intent = useIntent(documentAt, (id) => {
        if (id !== doc) researchDocuments.prepare(id);
    });

    if (index.state === LoadState.Missing) {
        return (
            <div className="flex min-h-[calc(100svh-var(--header-height)-1rem)]">
                <MissingArchive />
            </div>
        );
    }

    const isFromSearch = panel === ResearchPanel.Search && highlight !== null;
    return (
        <div
            className="flex h-[calc(100svh-var(--header-height))] overflow-hidden bg-background [--bars-above:0px] md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl"
            ref={measure}
            {...intent}
        >
            <ResearchBrowser
                index={index}
                list={list}
                onPanelChange={setPanel}
                openId={doc}
                panel={panel}
                place={listPlace(doc, width ?? 0)}
                search={{
                    mode,
                    onModeChange: setMode,
                    onOpen: (href) => {
                        router.push(href);
                    },
                    onQueryChange: setQuery,
                    opened: doc === null ? null : { doc, line: location.line },
                    query,
                    search,
                }}
            />
            {doc === null ? null : (
                <section
                    aria-label={t('reader.label')}
                    className="flex min-h-0 min-w-0 flex-1 flex-col"
                >
                    <ResearchReader
                        back={{
                            href: hrefWith(
                                researchHref(isFromSearch ? highlight : {}),
                            ),
                            label: t(
                                isFromSearch
                                    ? 'reader.backToResults'
                                    : 'reader.back',
                            ),
                        }}
                        entry={entry}
                        highlight={highlight}
                        id={doc}
                        isTocBeside={(width ?? 0) >= TEXT_AND_CONTENTS_REM}
                        neighbours={neighbours}
                        onNavigate={(line) => {
                            replaceAddress(
                                addressWith({ heading: null, line }),
                            );
                        }}
                        onSearchClear={() => {
                            setQuery('');
                        }}
                        target={target}
                    />
                </section>
            )}
        </div>
    );
}

function documentAt(element: Element): null | string {
    const link = element.closest<HTMLAnchorElement>('a[href]');
    return link?.origin === globalThis.location.origin
        ? parseResearchLocation(new URLSearchParams(link.search)).doc
        : null;
}

function isSameSearch(first: SettledSearch, second: SettledSearch): boolean {
    return first.query === second.query && first.mode === second.mode;
}

function listPlace(doc: null | string, width: number): ListPlace {
    if (doc === null) return ListPlace.Page;
    return width >= ALL_COLUMNS_REM ? ListPlace.Beside : ListPlace.Hidden;
}

function panelFor({ query }: ResearchLocation): ResearchPanel {
    return query === '' ? ResearchPanel.Documents : ResearchPanel.Search;
}
