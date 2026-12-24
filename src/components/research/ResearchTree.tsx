'use client';

import { cn } from 'cn';
import {
    ChevronDownIcon,
    FolderOpenIcon,
    ListFilterIcon,
    RefreshCwIcon,
    SearchXIcon,
    TriangleAlertIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useMemo, useState } from 'react';

import type {
    ResearchIndex,
    ResearchIndexEntry,
} from '~/lib/book/research/researchIndex';

import { EndedLogin } from '~/components/access/EndedLogin';
import { Persian } from '~/components/book/Persian';
import { MissingArchiveHint } from '~/components/research/MissingArchiveHint';
import { RESEARCH_KIND_LABELS } from '~/components/research/researchKindLabels';
import { typedDirection } from '~/components/search/typedDirection';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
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
import { Skeleton } from '~/components/ui/skeleton';
import { LoadStatus } from '~/hooks/useResearchJson';
import { useResearchRows } from '~/hooks/useResearchRows';
import {
    documentCount,
    filterResearchIndex,
} from '~/lib/book/research/researchBrowse';
import { researchHref } from '~/lib/book/research/researchLocation';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ResearchTreeProps {
    readonly index: null | ResearchIndex;
    readonly isSignedOut: boolean;
    readonly onRetry: () => void;
    readonly selectedId: null | string;
    readonly status: LoadStatus;
}

export const VIRTUALIZE_AFTER = 80;
const ROW_HEIGHT = 36;
const VIRTUAL_HEIGHT = 'h-[28rem]';
const SKELETON_ROWS = 8;

export function ResearchTree({
    index,
    isSignedOut,
    onRetry,
    selectedId,
    status,
}: ResearchTreeProps) {
    const t = useTranslations('research');
    const format = useFormat();
    const [filter, setFilter] = useState('');
    const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(
        () => new Map(),
    );
    const shown = useMemo(
        () => (index === null ? null : filterResearchIndex(index, filter)),
        [filter, index],
    );
    if (index === null || shown === null) {
        return status === LoadStatus.Loading || status === LoadStatus.Idle ? (
            <div
                aria-busy="true"
                aria-label={t('archive.loading')}
                className="flex flex-col gap-2 p-3"
                role="status"
            >
                {Array.from({ length: SKELETON_ROWS }, (_, row) => (
                    <Skeleton className="h-7 w-full" key={row} />
                ))}
            </div>
        ) : (
            <TreeMessage
                isSignedOut={isSignedOut}
                onRetry={onRetry}
                status={status}
            />
        );
    }

    const isFiltering = filter.trim() !== '';
    const total = documentCount(index);
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="p-3 pb-2">
                <InputGroup>
                    <InputGroupInput
                        aria-label={t('tree.filter')}
                        dir={typedDirection(filter)}
                        onChange={(event) => {
                            setFilter(event.target.value);
                        }}
                        placeholder={t('tree.placeholder')}
                        value={filter}
                    />
                    <InputGroupAddon>
                        <ListFilterIcon />
                    </InputGroupAddon>
                    {isFiltering ? (
                        <InputGroupAddon align="inline-end">
                            <InputGroupButton
                                aria-label={t('tree.clear')}
                                onClick={() => {
                                    setFilter('');
                                }}
                                size="icon-xs"
                            >
                                <XIcon />
                            </InputGroupButton>
                        </InputGroupAddon>
                    ) : null}
                </InputGroup>
                <p
                    aria-live="polite"
                    className="mt-2 text-xs text-muted-foreground tabular-nums"
                >
                    {isFiltering
                        ? t('tree.filtered', {
                              shown: format.count(documentCount(shown)),
                              total: format.count(total),
                          })
                        : t('tree.summary', {
                              documentCount: total,
                              documents: format.count(total),
                              kindCount: index.kinds.length,
                              kinds: format.count(index.kinds.length),
                          })}
                </p>
            </div>
            {shown.kinds.length === 0 ? (
                <Empty className="border-0 p-6">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <SearchXIcon />
                        </EmptyMedia>
                        <EmptyTitle>{t('tree.noMatches')}</EmptyTitle>
                        <EmptyDescription>
                            {t('tree.noMatchesHint')}
                        </EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : (
                <div
                    aria-label={t('archive.label')}
                    className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3"
                >
                    {shown.kinds.map((group) => {
                        const label = t(RESEARCH_KIND_LABELS[group.kind]);
                        const isOpen =
                            isFiltering ||
                            (choices.get(group.kind) ??
                                group.documents.some(
                                    (document) => document.id === selectedId,
                                ));
                        return (
                            <Collapsible
                                key={group.kind}
                                onOpenChange={(open) => {
                                    setChoices((current) =>
                                        new Map(current).set(group.kind, open),
                                    );
                                }}
                                open={isOpen}
                            >
                                <CollapsibleTrigger asChild>
                                    <Button
                                        className="group/kind w-full justify-between px-2 font-medium aria-expanded:not-hover:bg-transparent"
                                        size="sm"
                                        variant="ghost"
                                    >
                                        <span className="flex items-center gap-1.5">
                                            <ChevronDownIcon className="transition-transform ltr:group-data-[state=closed]/kind:-rotate-90 rtl:group-data-[state=closed]/kind:rotate-90" />
                                            {label}
                                        </span>
                                        <Badge
                                            className="tabular-nums"
                                            variant="secondary"
                                        >
                                            {format.count(
                                                group.documents.length,
                                            )}
                                        </Badge>
                                    </Button>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                    <DocumentList
                                        documents={group.documents}
                                        label={label}
                                        selectedId={selectedId}
                                    />
                                </CollapsibleContent>
                            </Collapsible>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function DocumentLink({
    document,
    isSelected,
    onFocus,
    onKeyDown,
    row,
    tabIndex,
}: Readonly<{
    document: ResearchIndexEntry;
    isSelected: boolean;
    onFocus?: () => void;
    onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
    row?: number;
    tabIndex?: number;
}>) {
    const format = useFormat();
    return (
        <Button
            asChild
            className={cn(
                'h-9 w-full justify-between gap-2 px-2 font-normal',
                isSelected && 'bg-accent font-medium',
            )}
            size="sm"
            variant="ghost"
        >
            <Link
                aria-current={isSelected ? 'page' : undefined}
                data-row={row}
                href={researchHref({ doc: document.id })}
                onFocus={onFocus}
                onKeyDown={onKeyDown}
                tabIndex={tabIndex}
                title={document.id}
            >
                <Persian className="min-w-0 truncate">{document.title}</Persian>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {format.count(document.words)}
                </span>
            </Link>
        </Button>
    );
}

function DocumentList({
    documents,
    label,
    selectedId,
}: Readonly<{
    documents: readonly ResearchIndexEntry[];
    label: string;
    selectedId: null | string;
}>) {
    if (documents.length > VIRTUALIZE_AFTER) {
        return (
            <VirtualDocumentList
                documents={documents}
                label={label}
                selectedId={selectedId}
            />
        );
    }
    return (
        <ul aria-label={label} className="flex flex-col ps-4">
            {documents.map((document) => (
                <li key={document.id}>
                    <DocumentLink
                        document={document}
                        isSelected={document.id === selectedId}
                    />
                </li>
            ))}
        </ul>
    );
}

function TreeMessage({
    isSignedOut,
    onRetry,
    status,
}: Readonly<{
    isSignedOut: boolean;
    onRetry: () => void;
    status: LoadStatus;
}>) {
    const t = useTranslations('research.archive');
    const isMissing = status === LoadStatus.Missing;
    return (
        <Empty className="border-0 p-6">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    {isMissing ? <FolderOpenIcon /> : <TriangleAlertIcon />}
                </EmptyMedia>
                <EmptyTitle>{t(isMissing ? 'missing' : 'failed')}</EmptyTitle>
                <EmptyDescription>
                    {isMissing ? (
                        <MissingArchiveHint />
                    ) : isSignedOut ? (
                        <EndedLogin />
                    ) : (
                        t('failedHint')
                    )}
                </EmptyDescription>
            </EmptyHeader>
            {isMissing ? null : (
                <EmptyContent>
                    <Button onClick={onRetry} size="sm" variant="outline">
                        <RefreshCwIcon />
                        {t('tryAgain')}
                    </Button>
                </EmptyContent>
            )}
        </Empty>
    );
}

function VirtualDocumentList({
    documents,
    label,
    selectedId,
}: Readonly<{
    documents: readonly ResearchIndexEntry[];
    label: string;
    selectedId: null | string;
}>) {
    const { onKeyDown, onRowFocus, rows, scroller, tabStop } = useResearchRows(
        documents.length,
        ROW_HEIGHT,
        documents.findIndex((document) => document.id === selectedId),
    );
    return (
        <div
            className={cn('overflow-y-auto ps-4', VIRTUAL_HEIGHT)}
            ref={scroller}
        >
            <ul
                aria-label={label}
                className="relative"
                style={{ height: rows.getTotalSize() }}
            >
                {rows.getVirtualItems().map((row) => {
                    const document = documents[row.index];
                    return document ? (
                        <li
                            className="absolute inset-x-0"
                            key={row.key}
                            style={{ height: row.size, top: row.start }}
                        >
                            <DocumentLink
                                document={document}
                                isSelected={document.id === selectedId}
                                onFocus={() => {
                                    onRowFocus(row.index);
                                }}
                                onKeyDown={onKeyDown}
                                row={row.index}
                                tabIndex={row.index === tabStop ? 0 : -1}
                            />
                        </li>
                    ) : null;
                })}
            </ul>
        </div>
    );
}
