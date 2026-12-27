'use client';

import { cn } from 'cn';
import {
    BookDashedIcon,
    EllipsisIcon,
    FilePenLineIcon,
    FilePlusIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type MouseEvent, useMemo } from 'react';

import { scopeHref } from '~/components/book/bookLocation';
import { BookText } from '~/components/book/BookText';
import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { useEditing } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { freeze } from '~/components/editor/frozenTarget';
import {
    StructureDialogKind,
    useStructureDialogs,
} from '~/components/editor/StructureDialogs';
import {
    LeafBadge,
    LeafSign,
    PlannedBadge,
} from '~/components/entry/EntryBadges';
import { ChangedRow } from '~/components/overview/ChangedRow';
import {
    CHAPTERS_SCOPE,
    CHAPTERS_SIZE,
    PART_COLUMN,
    partFilterValue,
} from '~/components/overview/chapterFilter';
import type { CellPlace, DataColumn } from '~/components/table/dataColumn';
import {
    DataTable,
    type TableEntry,
    type TableHeading,
} from '~/components/table/DataTable';
import { EmptyCell } from '~/components/table/EmptyCell';
import { TitleCell } from '~/components/table/TitleCell';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { IconTooltip, ReasonTooltip } from '~/components/ui/tooltip';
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
import { entryName, entryTitle, searchedNames } from '~/lib/book/labels';
import {
    type BookSnapshot,
    EntryKind,
    type SnapshotChapter,
    type SnapshotNote,
    type SnapshotPart,
} from '~/lib/book/snapshot';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { Link } from '~/lib/i18n/navigation';
import type { Translator } from '~/lib/i18n/Translator';
import { useFormat } from '~/lib/i18n/useFormat';
import { TableLayout } from '~/lib/table/tableLayout';

const ORDER_COLUMN = 'order';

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
    readonly editedAt: number | undefined;
    readonly editedLabel: null | string;
    readonly entry: SnapshotChapter | SnapshotNote;
    readonly identity: string;
    readonly key: string;
    readonly leaf: BookLeaf;
    readonly length: number;
    readonly order: number;
    readonly part: null | SnapshotPart;
}

export function ChapterTable({ now, snapshot }: ChapterTableProps) {
    const t = useTranslations('overview.table');
    const planned = useTranslations('common.entry')('planned');
    const format = useFormat();
    const { changedEntry } = useEditing();
    const structure = useMemo(() => bookStructure(snapshot), [snapshot]);
    const keys = useMemo(() => identityKeys(structure), [structure]);
    const columns = useMemo(() => {
        const shown = columnsFor(t, format, snapshot.parts, planned);
        return [...shown, actionsColumn(t, structure)];
    }, [format, planned, snapshot.parts, structure, t]);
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
                <EmptyContent>
                    <AddEntryButton />
                </EmptyContent>
            </Empty>
        );
    }

    const headingOf = (node: BookPartNode): TableHeading => ({
        action: (
            <EntryActions node={node} structure={structure}>
                <Button
                    aria-label={t('moreActions', { title: node.part.label })}
                    size="icon-sm"
                    variant="ghost"
                >
                    <EllipsisIcon />
                </Button>
            </EntryActions>
        ),
        id: `part-${String(node.part.number)}`,
        isMarked: keys.get(node) === changedEntry,
        key: keys.get(node) ?? `part-${String(node.part.number)}`,
        label: (
            <BookText
                className="text-xs font-medium text-muted-foreground"
                text={entryName(node.part)}
            />
        ),
    });

    const table = (
        <DataTable
            action={<AddEntryButton />}
            columns={columns}
            defaultSize={CHAPTERS_SIZE}
            group={{
                entriesOf: (page, isNarrowed) => {
                    if (!isNarrowed && rows.length === 0) {
                        return structure
                            .filter((node) => node.kind === EntryKind.Part)
                            .map((node) => ({ heading: headingOf(node) }));
                    }
                    const rowByLeaf = new Map(
                        page.map((row) => [row.leaf, row]),
                    );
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
                },
                orderColumn: ORDER_COLUMN,
            }}
            label={t('title')}
            rowKey={({ identity }) => identity}
            rowProps={({ entry, identity, key }) => ({
                className: cn(entry.planned && 'text-muted-foreground'),
                'data-marked': identity === changedEntry,
                'data-planned': entry.planned,
                'data-row': key,
            })}
            rows={rows}
            scope={CHAPTERS_SCOPE}
            searchLabel={t('search')}
        />
    );
    return changedEntry === null ? (
        table
    ) : (
        <>
            {table}
            <ChangedRow
                identity={changedEntry}
                key={changedEntry}
                structure={structure}
            />
        </>
    );
}

function actionsColumn(
    t: Translator<'overview.table'>,
    structure: readonly BookNode[],
): DataColumn<LeafRow> {
    return {
        cell: (row, { layout }) => (
            <LeafActions
                isCompact={layout === TableLayout.Compact}
                row={row}
                structure={structure}
            />
        ),
        header: t('actions'),
        id: 'actions',
        isHeaderHidden: true,
        width: 'w-40 [&:lang(nl)]:w-52',
    };
}

function columnsFor(
    t: Translator<'overview.table'>,
    format: LocaleFormat,
    parts: readonly SnapshotPart[],
    planned: string,
): DataColumn<LeafRow>[] {
    return [
        {
            cell: ({ leaf }) => <LeafNumber leaf={leaf} />,
            header: t('number'),
            id: ORDER_COLUMN,
            isNumeric: true,
            searchNumber: ({ leaf }) =>
                leaf.kind === EntryKind.Chapter
                    ? leaf.chapter.number
                    : undefined,
            sortValue: ({ order }) => order,
            width: 'w-16 rtl:w-20',
        },
        {
            cell: (row, place) => <LeafTitle place={place} row={row} />,
            header: t('chapter'),
            id: 'title',
            isMain: true,
            searchText: ({ entry }) => searchedNames(entry).join(' '),
            sortValue: ({ entry }) => entryTitle(entry),
        },
        {
            cell: ({ part }) =>
                part ? (
                    <span className="text-muted-foreground">{part.label}</span>
                ) : (
                    <EmptyCell />
                ),
            filter: {
                allLabel: t('allParts'),
                label: t('part'),
                options: [
                    ...parts.map((part) => ({
                        label: part.label,
                        value: partFilterValue(part.number),
                    })),
                    { label: t('withoutPart'), value: partFilterValue(null) },
                ],
                valueOf: ({ part }) => partFilterValue(part?.number ?? null),
            },
            from: TableLayout.Full,
            header: t('part'),
            id: PART_COLUMN,
            searchText: ({ part }) =>
                part ? searchedNames(part).join(' ') : '',
            sortValue: ({ part }) => part?.number,
            width: 'w-32',
        },
        {
            cell: ({ entry: { pages, planned } }) =>
                planned ? (
                    <EmptyCell />
                ) : (
                    <span className="tabular-nums">{format.range(pages)}</span>
                ),
            from: TableLayout.Medium,
            header: t('pages'),
            id: 'pages',
            isNumeric: true,
            sortValue: ({ entry }) =>
                entry.planned ? undefined : entry.pages.start,
            width: 'w-26',
        },
        {
            cell: ({ entry, length }) =>
                entry.planned ? (
                    <EmptyCell />
                ) : (
                    <span className="tabular-nums">
                        {format.number(length)}
                    </span>
                ),
            from: TableLayout.Wide,
            header: t('length'),
            id: 'length',
            isLargestFirst: true,
            isNumeric: true,
            sortValue: ({ entry, length }) =>
                entry.planned ? undefined : length,
            width: 'w-26 [&:lang(nl)]:w-36',
        },
        {
            cell: ({ entry }) =>
                entry.planned ? (
                    <EmptyCell />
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
                    { label: planned, value: WritingState.Planned },
                ],
                valueOf: ({ entry }) =>
                    entry.planned ? WritingState.Planned : WritingState.Written,
            },
            from: TableLayout.Medium,
            header: t('words'),
            id: 'words',
            isLargestFirst: true,
            isNumeric: true,
            sortValue: ({ entry }) => (entry.planned ? undefined : entry.words),
            width: 'w-24',
        },
        {
            cell: ({ entry }) =>
                entry.planned ? (
                    <EmptyCell />
                ) : (
                    <span className="text-muted-foreground tabular-nums">
                        {format.number(entry.sections.length)}
                    </span>
                ),
            from: TableLayout.Wide,
            header: t('sections'),
            id: 'sections',
            isLargestFirst: true,
            isNumeric: true,
            sortValue: ({ entry }) =>
                entry.planned ? undefined : entry.sections.length,
            width: 'w-26',
        },
        {
            cell: ({ editedLabel }) =>
                editedLabel === null ? (
                    <EmptyCell />
                ) : (
                    <span className="whitespace-normal text-muted-foreground">
                        {editedLabel}
                    </span>
                ),
            from: TableLayout.Wide,
            header: t('lastEdited'),
            id: 'edited',
            isLargestFirst: true,
            isNumeric: true,
            sortValue: ({ editedAt }) => editedAt,
            width: 'w-32',
        },
    ];
}

function LeafActions({
    isCompact,
    row,
    structure,
}: Readonly<{
    isCompact: boolean;
    row: LeafRow;
    structure: readonly BookNode[];
}>) {
    const t = useTranslations('overview.table');
    const edits = useBookEdits();
    const openDialog = useStructureDialogs();
    const { entry, leaf } = row;
    const reason = edits.isReady ? null : edits.waiting;
    const startLabel = t('startWritingOf', { title: entry.label });
    const start = {
        'aria-label': startLabel,
        disabled: !edits.isReady,
        onClick: ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
            if (edits.manifestSha === null) return;
            openDialog(
                {
                    frozen: freeze(leaf, structure, edits.manifestSha),
                    kind: StructureDialogKind.Start,
                },
                currentTarget,
            );
        },
        variant: 'ghost',
    } as const;
    return (
        <div className="flex items-center justify-end gap-1">
            {entry.planned ? (
                isCompact ? (
                    <IconTooltip description={reason} label={t('startWriting')}>
                        <Button {...start} size="icon-sm">
                            <FilePlusIcon />
                        </Button>
                    </IconTooltip>
                ) : (
                    <ReasonTooltip reason={reason}>
                        <Button {...start} size="sm">
                            {t('startWriting')}
                        </Button>
                    </ReasonTooltip>
                )
            ) : entry.file ? (
                <IconTooltip label={t('edit')}>
                    <Button asChild size="icon-sm" variant="ghost">
                        <Link
                            aria-label={t('editOf', { title: entry.label })}
                            href={editHref(entry.file)}
                        >
                            <FilePenLineIcon />
                        </Link>
                    </Button>
                </IconTooltip>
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

function LeafDetails({
    place: { isGrouped, layout },
    row: { editedLabel, entry, part },
}: Readonly<{ place: CellPlace; row: LeafRow }>) {
    const t = useTranslations('overview');
    const format = useFormat();
    const isCompact = layout === TableLayout.Compact;
    return (
        <>
            {part && !isGrouped && layout < TableLayout.Full ? (
                <span>{part.label}</span>
            ) : null}
            {entry.planned || layout >= TableLayout.Wide ? null : (
                <>
                    {isCompact ? (
                        <>
                            <span>
                                {t('charts.words', {
                                    wordCount: entry.words,
                                    words: format.count(entry.words),
                                })}
                            </span>
                            <span>{format.pageRange(entry.pages)}</span>
                        </>
                    ) : null}
                    <span>
                        {t('table.sectionCount', {
                            count: entry.sections.length,
                            sections: format.number(entry.sections.length),
                        })}
                    </span>
                    {editedLabel === null ? null : <span>{editedLabel}</span>}
                </>
            )}
        </>
    );
}

function LeafNumber({ leaf }: Readonly<{ leaf: BookLeaf }>) {
    return leaf.kind === EntryKind.Note ? (
        <LeafBadge leaf={leaf} />
    ) : (
        <span className="text-muted-foreground tabular-nums">
            <LeafSign leaf={leaf} />
        </span>
    );
}

function LeafTitle({
    place,
    row,
}: Readonly<{ place: CellPlace; row: LeafRow }>) {
    const { entry, leaf } = row;
    return (
        <TitleCell
            aside={
                <>
                    {leaf.kind === EntryKind.Note && entry.title ? (
                        <BookText
                            className="text-xs text-subtle-foreground"
                            text={entry.label}
                        />
                    ) : null}
                    {entry.planned ? <PlannedBadge /> : null}
                </>
            }
            details={<LeafDetails place={place} row={row} />}
            href={scopeHref(leafScope(leaf))}
            title={
                <BookText
                    className={cn(!entry.planned && 'font-medium')}
                    text={entryTitle(entry)}
                />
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
            editedAt: modifiedAt ? Date.parse(modifiedAt) : undefined,
            editedLabel: modifiedAt ? editedLabelOf(modifiedAt) : null,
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
