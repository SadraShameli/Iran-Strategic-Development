'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';

import type { DataColumn } from '~/components/table/dataColumn';
import type {
    ResearchIndex,
    ResearchIndexEntry,
} from '~/lib/book/research/researchIndex';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { Persian } from '~/components/book/Persian';
import { RESEARCH_KIND_LABELS } from '~/components/research/researchKindLabels';
import { DataTable } from '~/components/table/DataTable';
import { TitleCell } from '~/components/table/TitleCell';
import { useTableRows } from '~/components/table/useTableRows';
import { Badge } from '~/components/ui/badge';
import { useKeptPlace } from '~/hooks/useKeptPlace';
import { useTableView } from '~/hooks/useTableView';
import { documentsOf } from '~/lib/book/research/researchBrowse';
import { researchHref } from '~/lib/book/research/researchLocation';
import { useFormat } from '~/lib/i18n/useFormat';
import { KeptPlace } from '~/lib/scroll/keptPlace';
import { TableLayout } from '~/lib/table/tableLayout';
import { carryTableView } from '~/lib/table/tableView';

export enum ListPlace {
    Beside,
    Hidden,
    Page,
}

export interface DocumentList {
    readonly columns: readonly DataColumn<ResearchIndexEntry>[];
    readonly documents: readonly ResearchIndexEntry[];
    readonly ordered: readonly ResearchIndexEntry[];
}

const DOCUMENTS_SCOPE = KeptPlace.Documents;
const DEFAULT_SIZE = 25;
const NO_DOCUMENTS: ResearchIndex = { kinds: [] };

export function ResearchDocuments({
    list: { columns, documents },
    openId,
    place,
}: Readonly<{
    list: DocumentList;
    openId: null | string;
    place: ListPlace;
}>) {
    const t = useTranslations('research');
    const scroller = useRef<HTMLDivElement>(null);
    const params = useSearchParams();
    const view = carryTableView('', DOCUMENTS_SCOPE, params);
    useKeptPlace({
        attribute: 'data-row',
        content: place === ListPlace.Page ? view : null,
        name: DOCUMENTS_SCOPE,
        scroller,
    });
    useEffect(() => {
        if (openId === null || place !== ListPlace.Beside) return;
        const row = scroller.current?.querySelector(
            `[data-row="${CSS.escape(openId)}"]`,
        );
        row?.scrollIntoView({ block: 'center' });
    }, [openId, place, view]);
    return (
        <div
            className="min-h-0 flex-1 overflow-y-auto [--table-ground:var(--background)] [--table-top:0px]"
            data-slot="table-scroller"
            ref={scroller}
        >
            <DataTable
                columns={columns}
                defaultSize={DEFAULT_SIZE}
                label={t('archive.label')}
                openRow={openId}
                rowKey={({ id }) => id}
                rowProps={({ id }) => ({
                    className: id === openId ? 'bg-accent' : '',
                    'data-row': id,
                })}
                rows={documents}
                scope={DOCUMENTS_SCOPE}
                searchLabel={t('documents.search')}
            />
        </div>
    );
}

export function useDocumentList(
    index: null | ResearchIndex,
    openId: null | string,
): DocumentList {
    const t = useTranslations('research');
    const format = useFormat();
    const hrefWith = useListHref();
    const columns = useMemo(
        () => columnsFor(index ?? NO_DOCUMENTS, openId, hrefWith, t, format),
        [format, hrefWith, index, openId, t],
    );
    const documents = useMemo(
        () => documentsOf(index ?? NO_DOCUMENTS),
        [index],
    );
    const { view } = useTableView(DOCUMENTS_SCOPE, DEFAULT_SIZE);
    const { ordered } = useTableRows(columns, documents, view);
    return { columns, documents, ordered };
}

export function useListHref(): (href: string) => string {
    const params = useSearchParams();
    return useMemo(
        () => (href: string) => carryTableView(href, DOCUMENTS_SCOPE, params),
        [params],
    );
}

function columnsFor(
    index: ResearchIndex,
    openId: null | string,
    hrefWith: (href: string) => string,
    t: Translator<'research'>,
    format: LocaleFormat,
): DataColumn<ResearchIndexEntry>[] {
    return [
        {
            cell: ({ id, kind, parts, title, words }, { layout }) => (
                <TitleCell
                    aside={
                        layout === TableLayout.Compact ? null : (
                            <DocumentId id={id} />
                        )
                    }
                    details={
                        layout === TableLayout.Compact ? (
                            <>
                                <span>{t(RESEARCH_KIND_LABELS[kind])}</span>
                                <span>
                                    {t('documents.partCount', {
                                        count: parts.length,
                                        parts: format.count(parts.length),
                                    })}
                                </span>
                                <span>
                                    {t('reader.words', {
                                        count: words,
                                        words: format.count(words),
                                    })}
                                </span>
                                <DocumentId id={id} />
                            </>
                        ) : null
                    }
                    href={hrefWith(researchHref({ doc: id }))}
                    isCurrent={id === openId}
                    title={<Persian className="font-medium">{title}</Persian>}
                />
            ),
            header: t('documents.title'),
            id: 'title',
            isMain: true,
            searchText: ({ id, title }) => `${title}\n${id}`,
            sortValue: ({ title }) => title,
        },
        {
            cell: ({ kind }) => (
                <Badge className="font-normal" variant="outline">
                    {t(RESEARCH_KIND_LABELS[kind])}
                </Badge>
            ),
            filter: {
                allLabel: t('documents.allKinds'),
                label: t('documents.kind'),
                options: index.kinds.map(({ kind }) => ({
                    label: t(RESEARCH_KIND_LABELS[kind]),
                    value: kind,
                })),
                valueOf: ({ kind }) => kind,
            },
            from: TableLayout.Medium,
            header: t('documents.kind'),
            id: 'kind',
            sortValue: ({ kind }) => t(RESEARCH_KIND_LABELS[kind]),
            width: 'w-48',
        },
        {
            cell: ({ parts }) => (
                <span className="text-muted-foreground tabular-nums">
                    {format.count(parts.length)}
                </span>
            ),
            from: TableLayout.Medium,
            header: t('documents.parts'),
            id: 'parts',
            isLargestFirst: true,
            isNumeric: true,
            sortValue: ({ parts }) => parts.length,
            width: 'w-28',
        },
        {
            cell: ({ words }) => (
                <span className="tabular-nums">{format.count(words)}</span>
            ),
            from: TableLayout.Medium,
            header: t('documents.words'),
            id: 'words',
            isLargestFirst: true,
            isNumeric: true,
            sortValue: ({ words }) => words,
            width: 'w-28',
        },
    ];
}

function DocumentId({ id }: Readonly<{ id: string }>) {
    return (
        <span
            className="min-w-0 font-mono text-xs wrap-anywhere text-subtle-foreground"
            dir="ltr"
        >
            {id}
        </span>
    );
}
