'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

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
import { TITLE_COLUMN, TitleCell } from '~/components/table/TitleCell';
import { Badge } from '~/components/ui/badge';
import { researchHref } from '~/lib/book/research/researchLocation';
import { useFormat } from '~/lib/i18n/useFormat';

export const DOCUMENTS_SCOPE = 'documents';
const DEFAULT_SIZE = 25;

export function ResearchDocuments({
    index,
}: Readonly<{ index: ResearchIndex }>) {
    const t = useTranslations('research');
    const format = useFormat();
    const columns = useMemo(
        () => columnsFor(index, t, format),
        [format, index, t],
    );
    const documents = useMemo(
        () => index.kinds.flatMap((group) => group.documents),
        [index],
    );
    return (
        <div className="min-h-0 flex-1 overflow-y-auto [--card-spacing:--spacing(4)] lg:[--card-spacing:--spacing(6)]">
            <DataTable
                columns={columns}
                defaultSize={DEFAULT_SIZE}
                label={t('archive.label')}
                rowKey={({ id }) => id}
                rowProps={({ id }) => ({ 'data-row': id })}
                rows={documents}
                scope={DOCUMENTS_SCOPE}
                searchLabel={t('documents.search')}
                toolbarClassName="sticky top-0 z-10 bg-background py-3"
            />
        </div>
    );
}

function columnsFor(
    index: ResearchIndex,
    t: Translator<'research'>,
    format: LocaleFormat,
): DataColumn<ResearchIndexEntry>[] {
    return [
        {
            cell: ({ id, title }) => (
                <TitleCell
                    detail={
                        <span className="truncate font-mono" dir="ltr">
                            {id}
                        </span>
                    }
                    href={researchHref({ doc: id })}
                    title={
                        <Persian className="truncate font-medium" title={title}>
                            {title}
                        </Persian>
                    }
                />
            ),
            className: cn(TITLE_COLUMN, 'min-w-44'),
            header: t('documents.title'),
            id: 'title',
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
            header: t('documents.kind'),
            id: 'kind',
            sortValue: ({ kind }) => t(RESEARCH_KIND_LABELS[kind]),
        },
        {
            cell: ({ parts }) => (
                <span className="text-muted-foreground tabular-nums">
                    {format.count(parts.length)}
                </span>
            ),
            className: '@max-xl/table:hidden',
            header: t('documents.parts'),
            id: 'parts',
            isNumeric: true,
            sortValue: ({ parts }) => parts.length,
        },
        {
            cell: ({ words }) => (
                <span className="tabular-nums">{format.count(words)}</span>
            ),
            header: t('documents.words'),
            id: 'words',
            isNumeric: true,
            sortValue: ({ words }) => words,
        },
    ];
}
