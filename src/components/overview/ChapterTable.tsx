'use client';

import { cn } from 'cn';
import {
    BookDashedIcon,
    EllipsisIcon,
    FilePenLineIcon,
    NotebookTextIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { DataColumn } from '~/components/table/dataColumn';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { useEditing } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import {
    CHAPTERS_SCOPE,
    CHAPTERS_SIZE,
    PART_COLUMN,
    partFilterValue,
} from '~/components/overview/chapterFilter';
import {
    DataTable,
    type TableEntry,
    type TableHeading,
} from '~/components/table/DataTable';
import { TITLE_COLUMN, TitleCell } from '~/components/table/TitleCell';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { useBookEdits } from '~/hooks/useBookEdits';
import {
    type BookLeaf,
    bookLeaves,
    type BookNode,
    type BookPartNode,
    bookStructure,
    leafEntry,
    leafKey,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import { editHref } from '~/lib/book/editing/editTargets';
import { identityKeys } from '~/lib/book/editing/entryIdentity';
import { pageInBookOrder } from '~/lib/book/editing/pageInBookOrder';
import { expectationOf } from '~/lib/book/editing/structureEdits';
import {
    type BookSnapshot,
    EntryKind,
    type SnapshotChapter,
    type SnapshotNote,
    type SnapshotPart,
} from '~/lib/book/snapshot';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

enum WritingState {
    Planned = 'planned',
    Written = 'written',
}

export interface ChapterTableProps {
    readonly now: number;
    readonly snapshot: Pick<
        BookSnapshot,
        'chapters' | 'entries' | 'notes' | 'parts'
    >;
}

interface LeafRow {
    readonly editedAt: number;
    readonly editedLabel: string;
    readonly entry: SnapshotChapter | SnapshotNote;
    readonly identity: string;
    readonly key: string;
    readonly leaf: BookLeaf;
    readonly length: number;
    readonly order: number;
    readonly part: null | SnapshotPart;
}

const NO_VALUE = '–';

export function ChapterTable({ now, snapshot }: ChapterTableProps) {
    const t = useTranslations('overview.table');
    const format = useFormat();
    const { isEnabled } = useEditing();
    const structure = useMemo(() => bookStructure(snapshot), [snapshot]);
    const keys = useMemo(() => identityKeys(structure), [structure]);
    const columns = useMemo(() => {
        const shown = columnsFor(t, format, snapshot.parts);
        return isEnabled ? [...shown, actionsColumn(t, structure)] : shown;
    }, [format, isEnabled, snapshot.parts, structure, t]);
    const rows = useMemo(
        () =>
            rowsOf(
                bookLeaves(structure),
                snapshot.parts,
                (modifiedAt) => format.relativeTime(modifiedAt, now),
                keys,
            ),
        [format, keys, now, structure, snapshot.parts],
    );

    if (structure.length === 0) {
        return (
            <Empty>
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <BookDashedIcon />
                    </EmptyMedia>
                    <EmptyTitle>{t('empty')}</EmptyTitle>
                    <EmptyDescription>{t('emptyHint')}</EmptyDescription>
                </EmptyHeader>
            </Empty>
        );
    }

    const headingOf = (node: BookPartNode): TableHeading => ({
        action: isEnabled ? (
            <EntryActions node={node} structure={structure}>
                <Button
                    aria-label={t('moreActions', { title: node.part.label })}
                    size="icon-sm"
                    variant="ghost"
                >
                    <EllipsisIcon />
                </Button>
            </EntryActions>
        ) : undefined,
        id: `part-${String(node.part.number)}`,
        key: keys.get(node) ?? `part-${String(node.part.number)}`,
        label: (
            <Persian className="block w-fit text-xs font-medium text-muted-foreground">
                {node.part.label}: {node.part.title}
            </Persian>
        ),
    });

    return (
        <DataTable
            columns={columns}
            defaultSize={CHAPTERS_SIZE}
            group={(page, isNarrowed) => {
                if (!isNarrowed && rows.length === 0) {
                    return structure
                        .filter((node) => node.kind === EntryKind.Part)
                        .map((node) => ({ heading: headingOf(node) }));
                }
                const rowByLeaf = new Map(page.map((row) => [row.leaf, row]));
                return pageInBookOrder(
                    structure,
                    new Set(rowByLeaf.keys()),
                    !isNarrowed,
                ).flatMap((node): TableEntry<LeafRow>[] => {
                    if (node.kind === EntryKind.Part) {
                        return [{ heading: headingOf(node) }];
                    }
                    const row = rowByLeaf.get(node);
                    return row ? [{ row }] : [];
                });
            }}
            label={t('title')}
            rowKey={({ identity }) => identity}
            rowProps={({ entry, key }) => ({
                className: cn(entry.planned && 'text-muted-foreground'),
                'data-planned': entry.planned,
                'data-row': key,
            })}
            rows={rows}
            scope={CHAPTERS_SCOPE}
            searchLabel={t('search')}
        />
    );
}

function actionsColumn(
    t: Translator<'overview.table'>,
    structure: readonly BookNode[],
): DataColumn<LeafRow> {
    return {
        cell: (row) => <LeafActions row={row} structure={structure} />,
        className: 'w-0 text-end',
        header: t('actions'),
        id: 'actions',
        isHeaderHidden: true,
    };
}

function columnsFor(
    t: Translator<'overview.table'>,
    format: LocaleFormat,
    parts: readonly SnapshotPart[],
): DataColumn<LeafRow>[] {
    return [
        {
            cell: ({ leaf }) => <LeafNumber leaf={leaf} />,
            header: t('number'),
            id: 'order',
            sortValue: ({ order }) => order,
        },
        {
            cell: (row) => <LeafTitle row={row} />,
            className: cn(TITLE_COLUMN, 'min-w-64'),
            header: t('chapter'),
            id: 'title',
            searchText: ({ entry }) => `${entry.label}: ${entry.title}`,
            sortValue: ({ entry }) => entry.title || entry.label,
        },
        {
            cell: ({ part }) =>
                part ? (
                    <Persian className="text-muted-foreground">
                        {part.label}
                    </Persian>
                ) : (
                    <span className="text-muted-foreground">{NO_VALUE}</span>
                ),
            filter: {
                allLabel: t('allParts'),
                label: t('part'),
                options: [
                    ...parts.map((part) => ({
                        label: <Persian>{part.label}</Persian>,
                        value: partFilterValue(part.number),
                    })),
                    { label: t('withoutPart'), value: partFilterValue(null) },
                ],
                valueOf: ({ part }) => partFilterValue(part?.number ?? null),
            },
            header: t('part'),
            id: PART_COLUMN,
            searchText: ({ part }) =>
                part ? `${part.label}: ${part.title}` : '',
            sortValue: ({ part }) => part?.number ?? 0,
        },
        {
            cell: ({ entry: { pages } }) => (
                <span className="tabular-nums">
                    {pages.start === pages.end
                        ? format.number(pages.start)
                        : t('pageSpan', {
                              end: format.number(pages.end),
                              start: format.number(pages.start),
                          })}
                </span>
            ),
            header: t('pages'),
            id: 'pages',
            isNumeric: true,
            sortValue: ({ entry }) => entry.pages.start,
        },
        {
            cell: ({ length }) => (
                <span className="tabular-nums">{format.number(length)}</span>
            ),
            header: t('length'),
            id: 'length',
            isNumeric: true,
            sortValue: ({ length }) => length,
        },
        {
            cell: ({ entry }) =>
                entry.planned ? (
                    <Badge
                        className="font-normal text-muted-foreground"
                        variant="outline"
                    >
                        {t('planned')}
                    </Badge>
                ) : (
                    <span className="tabular-nums">
                        {format.count(entry.words)}
                    </span>
                ),
            filter: {
                allLabel: t('allStates'),
                label: t('state'),
                options: [
                    { label: t('written'), value: WritingState.Written },
                    { label: t('planned'), value: WritingState.Planned },
                ],
                valueOf: ({ entry }) =>
                    entry.planned ? WritingState.Planned : WritingState.Written,
            },
            header: t('words'),
            id: 'words',
            isNumeric: true,
            sortValue: ({ entry }) => entry.words,
        },
        {
            cell: ({ entry }) => (
                <span className="text-muted-foreground tabular-nums">
                    {format.number(entry.sections.length)}
                </span>
            ),
            header: t('sections'),
            id: 'sections',
            isNumeric: true,
            sortValue: ({ entry }) => entry.sections.length,
        },
        {
            cell: ({ editedLabel }) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {editedLabel}
                </span>
            ),
            header: t('lastEdited'),
            id: 'edited',
            isNumeric: true,
            sortValue: ({ editedAt }) => editedAt,
        },
    ];
}

function LeafActions({
    row,
    structure,
}: Readonly<{ row: LeafRow; structure: readonly BookNode[] }>) {
    const t = useTranslations('overview.table');
    const edits = useBookEdits();
    const { entry, leaf } = row;
    return (
        <div className="flex items-center justify-end gap-1">
            {entry.planned ? (
                <Button
                    disabled={!edits.isReady}
                    onClick={() => {
                        if (edits.manifestSha === null) return;
                        void edits.startWriting(leafScope(leaf), {
                            expectation: expectationOf(leaf),
                            manifestSha: edits.manifestSha,
                        });
                    }}
                    size="sm"
                    title={edits.isReady ? undefined : t('rebuildFirst')}
                    variant="ghost"
                >
                    {t('startWriting')}
                </Button>
            ) : entry.file ? (
                <Button asChild size="icon-sm" variant="ghost">
                    <Link aria-label={t('edit')} href={editHref(entry.file)}>
                        <FilePenLineIcon />
                    </Link>
                </Button>
            ) : null}
            <EntryActions node={leaf} structure={structure}>
                <Button
                    aria-label={t('moreActions', { title: entry.label })}
                    size="icon-sm"
                    variant="ghost"
                >
                    <EllipsisIcon />
                </Button>
            </EntryActions>
        </div>
    );
}

function LeafNumber({ leaf }: Readonly<{ leaf: BookLeaf }>) {
    const t = useTranslations('overview.table');
    const format = useFormat();
    return leaf.kind === EntryKind.Note ? (
        <Badge className="px-1" variant="secondary">
            <NotebookTextIcon aria-label={t('note')} />
        </Badge>
    ) : (
        <span className="text-muted-foreground tabular-nums">
            {format.number(leaf.chapter.number)}
        </span>
    );
}

function LeafTitle({ row }: Readonly<{ row: LeafRow }>) {
    const { entry, leaf } = row;
    return (
        <TitleCell
            detail={<Persian>{entry.label}</Persian>}
            href={scopeHref(leafScope(leaf))}
            title={
                <Persian
                    className={cn(
                        'truncate font-medium',
                        entry.planned && 'font-normal',
                    )}
                    title={entry.title || entry.label}
                >
                    {entry.title || entry.label}
                </Persian>
            }
        />
    );
}

function rowsOf(
    leaves: readonly BookLeaf[],
    parts: readonly SnapshotPart[],
    editedLabelOf: (modifiedAt: string) => string,
    identities: ReadonlyMap<BookNode, string>,
): LeafRow[] {
    const partByNumber = new Map(parts.map((part) => [part.number, part]));
    return leaves.map((leaf, order) => {
        const entry = leafEntry(leaf);
        const { modifiedAt } = entry;
        return {
            editedAt: modifiedAt ? Date.parse(modifiedAt) : 0,
            editedLabel: modifiedAt ? editedLabelOf(modifiedAt) : NO_VALUE,
            entry,
            identity: identities.get(leaf) ?? leafKey(leaf),
            key: leafKey(leaf),
            leaf,
            length: entry.pages.end - entry.pages.start + 1,
            order,
            part:
                leaf.kind === EntryKind.Chapter && leaf.chapter.part !== null
                    ? (partByNumber.get(leaf.chapter.part) ?? null)
                    : null,
        };
    });
}
