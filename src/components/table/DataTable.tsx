'use client';

import type { ReactNode } from 'react';

import { cn } from 'cn';
import {
    ArrowDownIcon,
    ArrowUpDownIcon,
    ArrowUpIcon,
    SearchXIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { DataColumn } from '~/components/table/dataColumn';

import { TablePager } from '~/components/table/TablePager';
import { TableToolbar } from '~/components/table/TableToolbar';
import { useTableRows } from '~/components/table/useTableRows';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';
import { useTableView } from '~/hooks/useTableView';
import { nextSort, type TableSort } from '~/lib/table/tableView';

export interface DataTableProps<Row> {
    readonly columns: readonly DataColumn<Row>[];
    readonly defaultSize: number;
    readonly group?: (
        rows: readonly Row[],
        isNarrowed: boolean,
    ) => readonly TableEntry<Row>[];
    readonly label: string;
    readonly rowKey: (row: Row) => string;
    readonly rowProps: (row: Row) => RowProps;
    readonly rows: readonly Row[];
    readonly scope: string;
    readonly searchLabel: string;
    readonly toolbarClassName?: string;
}

export type TableEntry<Row> =
    { readonly heading: TableHeading } | { readonly row: Row };

export interface TableHeading {
    readonly action?: ReactNode;
    readonly id: string;
    readonly key: string;
    readonly label: ReactNode;
}

interface RowProps {
    readonly className?: string;
    readonly [name: `data-${string}`]: boolean | string;
}

const EDGES =
    '[&_tr>*:first-child]:ps-(--card-spacing) [&_tr>*:last-child]:pe-(--card-spacing)';

export function DataTable<Row extends object>({
    columns,
    defaultSize,
    group,
    label,
    rowKey,
    rowProps,
    rows: data,
    scope,
    searchLabel,
    toolbarClassName,
}: DataTableProps<Row>) {
    const { change, view: asked } = useTableView(scope, defaultSize);
    const { isNarrowed, page, rows, sort, total, view } = useTableRows(
        columns,
        data,
        asked,
    );
    const entries: readonly TableEntry<Row>[] =
        group && (sort === null || data.length === 0)
            ? group(rows, isNarrowed)
            : rows.map((row) => ({ row }));
    return (
        <div
            className="@container/table flex min-w-0 flex-col"
            data-slot="data-table"
        >
            <TableToolbar
                canReset={isNarrowed || sort !== null}
                className={toolbarClassName}
                filters={columns.flatMap(({ filter, id }) =>
                    filter ? { ...filter, id } : [],
                )}
                onChange={change}
                onReset={() => {
                    change({ filters: {}, query: '', sort: null });
                }}
                searchLabel={searchLabel}
                view={view}
            />
            <Table aria-label={label} className={EDGES}>
                <TableHeader>
                    <TableRow>
                        {columns.map((column) => (
                            <ColumnHead
                                column={column}
                                key={column.id}
                                onSort={() => {
                                    change({ sort: nextSort(sort, column.id) });
                                }}
                                sort={sort}
                            />
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {entries.length === 0 ? (
                        <TableRow className="hover:bg-transparent">
                            <TableCell colSpan={columns.length}>
                                <NoMatches />
                            </TableCell>
                        </TableRow>
                    ) : (
                        entries.map((entry) =>
                            'heading' in entry ? (
                                <HeadingRow
                                    columnCount={columns.length}
                                    heading={entry.heading}
                                    key={entry.heading.key}
                                />
                            ) : (
                                <TableRow
                                    key={rowKey(entry.row)}
                                    {...rowProps(entry.row)}
                                >
                                    {columns.map((column) => (
                                        <TableCell
                                            className={cn(
                                                'h-10 py-1',
                                                column.isNumeric && 'text-end',
                                                column.className,
                                            )}
                                            key={column.id}
                                        >
                                            {column.cell(entry.row)}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ),
                        )
                    )}
                </TableBody>
            </Table>
            <TablePager
                label={label}
                onChange={change}
                page={page}
                size={view.size}
                total={total}
            />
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
    const { header, id, isHeaderHidden, isNumeric, sortValue } = column;
    const isSorted = sort?.columnId === id;
    const className = cn(
        'h-9',
        isNumeric && 'text-end',
        isHeaderHidden && 'w-0',
        column.className,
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
                    isNumeric && 'flex-row-reverse',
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
    heading,
}: Readonly<{ columnCount: number; heading: TableHeading }>) {
    const { action, id, label } = heading;
    return (
        <TableRow className="hover:bg-transparent" data-row={id}>
            <TableCell
                className="h-8 py-0.5"
                colSpan={action ? columnCount - 1 : columnCount}
            >
                {label}
            </TableCell>
            {action ? (
                <TableCell className="h-8 py-0.5 text-end">{action}</TableCell>
            ) : null}
        </TableRow>
    );
}

function NoMatches() {
    const t = useTranslations('table');
    return (
        <Empty className="border-0 p-8">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <SearchXIcon />
                </EmptyMedia>
                <EmptyTitle>{t('noMatches')}</EmptyTitle>
                <EmptyDescription>{t('noMatchesHint')}</EmptyDescription>
            </EmptyHeader>
        </Empty>
    );
}

function SortIcon({
    direction,
}: Readonly<{ direction: 'ascending' | 'descending' | null }>) {
    if (direction === null) {
        return <ArrowUpDownIcon aria-hidden className="size-3.5 opacity-40" />;
    }
    return direction === 'ascending' ? (
        <ArrowUpIcon aria-hidden className="size-3.5" />
    ) : (
        <ArrowDownIcon aria-hidden className="size-3.5" />
    );
}
