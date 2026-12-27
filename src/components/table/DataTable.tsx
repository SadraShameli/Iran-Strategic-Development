'use client';

import { cn } from 'cn';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type CSSProperties,
    type ReactNode,
    useEffect,
    useEffectEvent,
    useState,
} from 'react';

import { NothingFound } from '~/components/state/NothingFound';
import type { DataColumn } from '~/components/table/dataColumn';
import { TablePager } from '~/components/table/TablePager';
import { TableToolbar } from '~/components/table/TableToolbar';
import { useTableRows } from '~/components/table/useTableRows';
import { Button } from '~/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';
import { useHeight, useTableLayout } from '~/hooks/useTableLayout';
import { useTableView } from '~/hooks/useTableView';
import { TableLayout } from '~/lib/table/tableLayout';
import {
    nextSort,
    type TableSort,
    type TableView,
} from '~/lib/table/tableView';

export interface DataTableProps<Row> {
    readonly action?: ReactNode;
    readonly columns: readonly DataColumn<Row>[];
    readonly defaultSize: number;
    readonly group?: TableGroups<Row>;
    readonly label: string;
    readonly openRow?: null | string;
    readonly rowKey: (row: Row) => string;
    readonly rowProps: (row: Row) => RowProps;
    readonly rows: readonly Row[];
    readonly scope: string;
    readonly searchLabel: string;
}

export type TableEntry<Row> =
    { readonly heading: TableHeading } | { readonly row: Row };

export interface TableHeading {
    readonly action?: ReactNode;
    readonly id: string;
    readonly isMarked?: boolean;
    readonly key: string;
    readonly label: ReactNode;
}

interface RowProps {
    readonly className?: string;
    readonly [name: `data-${string}`]: boolean | string;
}

interface TableGroups<Row> {
    readonly entriesOf: (
        rows: readonly Row[],
        isNarrowed: boolean,
    ) => readonly TableEntry<Row>[];
    readonly orderColumn: string;
}

const EDGES =
    '[&_tr>*:first-child]:ps-(--card-spacing) [&_tr>*:last-child]:pe-(--card-spacing)';
const UNDER_THE_HEAD =
    '[&_tbody]:[--bars-above:calc(var(--table-top,var(--header-height))+var(--toolbar-height)+2.25rem)]';
const DIGITS_TO_THE_RIGHT = 'text-end rtl:text-start';
const SCROLLER = '[data-slot="table-scroller"]';

export function DataTable<Row extends object>({
    action,
    columns,
    defaultSize,
    group,
    label,
    openRow = null,
    rowKey,
    rowProps,
    rows: data,
    scope,
    searchLabel,
}: DataTableProps<Row>) {
    const t = useTranslations('table');
    const [root, setRoot] = useState<HTMLDivElement | null>(null);
    const layout = useTableLayout(root);
    const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
    const toolbarHeight = useHeight(toolbar);
    const { change, view: asked } = useTableView(scope, defaultSize);
    const { isNarrowed, ordered, page, rows, sort, total, view } = useTableRows(
        columns,
        data,
        asked,
    );
    const showPageOf = useEffectEvent((key: string) => {
        const index = ordered.findIndex((row) => rowKey(row) === key);
        const wanted = Math.floor(index / view.size) + 1;
        if (index !== -1 && wanted !== page) change({ page: wanted });
    });
    useEffect(() => {
        if (openRow !== null) showPageOf(openRow);
    }, [openRow]);
    const isInOrder =
        sort === null ||
        data.length === 0 ||
        (sort.columnId === group?.orderColumn && !sort.isDescending);
    const isGrouped = group !== undefined && isInOrder;
    const entries: readonly TableEntry<Row>[] = isGrouped
        ? group.entriesOf(rows, isNarrowed)
        : rows.map((row) => ({ row }));
    const shown = columns.filter(
        ({ from = TableLayout.Compact }) => from <= layout,
    );
    const isCompact = layout === TableLayout.Compact;
    const update = (patch: Partial<TableView>) => {
        change(patch);
        if (root) showTop(root);
    };
    const sortBy = ({ id, isLargestFirst = false }: DataColumn<Row>) => {
        update({ sort: nextSort(sort, id, isLargestFirst) });
    };
    return (
        <div
            className="flex min-w-0 scroll-mt-(--table-top,var(--header-height)) flex-col"
            data-slot="data-table"
            ref={setRoot}
            style={toolbarStyle(toolbarHeight)}
        >
            <TableToolbar
                action={action}
                columns={columns}
                isCompact={isCompact}
                onChange={update}
                ref={setToolbar}
                searchLabel={searchLabel}
                sort={sort}
                view={view}
            />
            {entries.length === 0 ? (
                <NothingFound
                    hint={t(
                        Object.keys(view.filters).length > 0
                            ? 'noMatchesHint'
                            : 'noMatchesHintPlain',
                    )}
                />
            ) : (
                <Table
                    aria-label={label}
                    className={cn(
                        EDGES,
                        UNDER_THE_HEAD,
                        isCompact ? 'border-t' : 'table-fixed',
                    )}
                >
                    {isCompact ? null : (
                        <TableHeader>
                            <TableRow className="border-0">
                                {shown.map((column) => (
                                    <ColumnHead
                                        column={column}
                                        key={column.id}
                                        onSort={() => {
                                            sortBy(column);
                                        }}
                                        sort={sort}
                                    />
                                ))}
                            </TableRow>
                        </TableHeader>
                    )}
                    <TableBody>
                        {entries.map((entry) =>
                            'heading' in entry ? (
                                <HeadingRow
                                    columnCount={shown.length}
                                    heading={entry.heading}
                                    key={entry.heading.key}
                                />
                            ) : (
                                <TableRow
                                    key={rowKey(entry.row)}
                                    {...rowProps(entry.row)}
                                >
                                    {shown.map((column) => (
                                        <TableCell
                                            className={cn(
                                                'h-10 py-1 pointer-coarse:h-11',
                                                column.isMain &&
                                                    'py-2 wrap-anywhere whitespace-normal',
                                                isCompact &&
                                                    (column.isMain
                                                        ? 'w-full'
                                                        : 'w-0'),
                                                column.isNumeric &&
                                                    DIGITS_TO_THE_RIGHT,
                                            )}
                                            key={column.id}
                                        >
                                            {column.cell(entry.row, {
                                                isGrouped,
                                                layout,
                                            })}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ),
                        )}
                    </TableBody>
                </Table>
            )}
            {total === 0 ? null : (
                <TablePager
                    isCompact={isCompact}
                    label={label}
                    onChange={update}
                    page={page}
                    size={view.size}
                    total={total}
                />
            )}
        </div>
    );
}

function ColumnHead<Row>({
    column,
    onSort,
    sort,
}: Readonly<{
    column: DataColumn<Row>;
    onSort: () => void;
    sort: null | TableSort;
}>) {
    const { header, id, isHeaderHidden, isNumeric, sortValue, width } = column;
    const isSorted = sort?.columnId === id;
    const className = cn(
        'sticky top-[calc(var(--table-top,var(--header-height))+var(--toolbar-height))] z-5 h-9 bg-(--table-ground,var(--card)) shadow-[inset_0_-1px_0_var(--border)]',
        isNumeric && DIGITS_TO_THE_RIGHT,
        width,
    );
    if (!sortValue) {
        return (
            <TableHead className={className}>
                <span className={cn(isHeaderHidden && 'sr-only')}>
                    {header}
                </span>
            </TableHead>
        );
    }
    const direction = sort?.isDescending ? 'descending' : 'ascending';
    return (
        <TableHead
            aria-sort={isSorted ? direction : 'none'}
            className={className}
        >
            <Button
                className={cn(
                    '-mx-2 px-2 has-[>svg]:px-2',
                    isNumeric && 'ltr:flex-row-reverse',
                )}
                onClick={onSort}
                size="sm"
                variant="ghost"
            >
                {header}
                <SortIcon direction={isSorted ? direction : null} />
            </Button>
        </TableHead>
    );
}

function HeadingRow({
    columnCount,
    heading: { action, id, isMarked = false, label },
}: Readonly<{ columnCount: number; heading: TableHeading }>) {
    return (
        <TableRow data-marked={isMarked} data-row={id}>
            <TableCell
                className="h-8 py-0.5 whitespace-normal"
                colSpan={columnCount}
            >
                <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0">{label}</span>
                    {action}
                </div>
            </TableCell>
        </TableRow>
    );
}

function showTop(root: HTMLElement): void {
    const visibleTop = root.closest(SCROLLER)?.getBoundingClientRect().top ?? 0;
    if (root.getBoundingClientRect().top < visibleTop) {
        root.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
}

function SortIcon({
    direction,
}: Readonly<{ direction: 'ascending' | 'descending' | null }>) {
    if (direction === null) {
        return <ArrowUpDownIcon aria-hidden className="size-3.5 opacity-75" />;
    }
    return direction === 'ascending' ? (
        <ArrowUpIcon aria-hidden className="size-3.5 text-foreground" />
    ) : (
        <ArrowDownIcon aria-hidden className="size-3.5 text-foreground" />
    );
}

function toolbarStyle(
    height: number,
): CSSProperties & Record<`--${string}`, string> {
    return { '--toolbar-height': `${String(height)}px` };
}
