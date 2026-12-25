'use client';

import {
    type ColumnDef,
    columnFilteringFeature,
    createFilteredRowModel,
    createSortedRowModel,
    globalFilteringFeature,
    rowSortingFeature,
    tableFeatures,
    useTable,
} from '@tanstack/react-table';
import { useMemo } from 'react';

import type { DataColumn } from '~/components/table/dataColumn';

import { toAsciiDigits } from '~/lib/book/persian';
import { textMatcher } from '~/lib/book/search/textMatcher';
import {
    isNarrowed,
    pageCount,
    type TableSort,
    type TableView,
} from '~/lib/table/tableView';

export interface TableRows<Row> {
    readonly isNarrowed: boolean;
    readonly ordered: readonly Row[];
    readonly page: number;
    readonly rows: readonly Row[];
    readonly sort: null | TableSort;
    readonly total: number;
    readonly view: TableView;
}

const features = tableFeatures({
    columnFilteringFeature,
    filteredRowModel: createFilteredRowModel(),
    globalFilteringFeature,
    rowSortingFeature,
    sortedRowModel: createSortedRowModel(),
});

const COLLATOR = new Intl.Collator('fa', { numeric: true });

export function useTableRows<Row extends object>(
    columns: readonly DataColumn<Row>[],
    data: readonly Row[],
    asked: TableView,
): TableRows<Row> {
    const view = useMemo(() => knownView(asked, columns), [asked, columns]);
    const definitions = useMemo(
        () => columns.map((column) => definitionOf(column)),
        [columns],
    );
    const isMatch = useMemo(() => textMatcher(view.query), [view.query]);
    const state = useMemo(
        () => ({
            columnFilters: Object.entries(view.filters).map(([id, value]) => ({
                id,
                value,
            })),
            globalFilter: view.query,
            sorting:
                view.sort === null
                    ? []
                    : [
                          {
                              desc: view.sort.isDescending,
                              id: view.sort.columnId,
                          },
                      ],
        }),
        [view],
    );
    const columnById = useMemo(
        () => new Map(columns.map((column) => [column.id, column])),
        [columns],
    );
    const table = useTable({
        columns: definitions,
        data,
        features,
        getColumnCanGlobalFilter: ({ id }) => {
            const column = columnById.get(id);
            return Boolean(column?.searchText ?? column?.searchNumber);
        },
        globalFilterFn: ({ original }, columnId) => {
            const column = columnById.get(columnId);
            return (
                isMatch === null ||
                isMatch(column?.searchText?.(original) ?? '') ||
                isNumber(view.query, column?.searchNumber?.(original))
            );
        },
        state,
    });
    const matched = table.getRowModel().rows;
    const ordered = useMemo(
        () => matched.map(({ original }) => original),
        [matched],
    );
    const page = Math.min(view.page, pageCount(ordered.length, view.size));
    return {
        isNarrowed: isNarrowed(view),
        ordered,
        page,
        rows: ordered.slice((page - 1) * view.size, page * view.size),
        sort: view.sort,
        total: ordered.length,
        view,
    };
}

function compareValues(first: unknown, second: unknown): number {
    return typeof first === 'number' && typeof second === 'number'
        ? first - second
        : COLLATOR.compare(String(first), String(second));
}

function definitionOf<Row extends object>({
    filter,
    id,
    sortValue,
}: DataColumn<Row>): ColumnDef<typeof features, Row> {
    return {
        accessorFn: sortValue ?? (() => ''),
        filterFn: (row, _columnId, value) =>
            filter?.valueOf(row.original) === value,
        id,
        sortFn: (first, second, columnId) =>
            compareValues(first.getValue(columnId), second.getValue(columnId)),
        sortUndefined: 'last',
    };
}

function isNumber(query: string, value: number | undefined): boolean {
    return value !== undefined && toAsciiDigits(query) === String(value);
}

function knownView<Row>(
    view: TableView,
    columns: readonly DataColumn<Row>[],
): TableView {
    const byId = new Map(columns.map((column) => [column.id, column]));
    return {
        ...view,
        filters: Object.fromEntries(
            Object.entries(view.filters).filter(([id, value]) =>
                byId
                    .get(id)
                    ?.filter?.options.some((option) => option.value === value),
            ),
        ),
        sort:
            view.sort !== null && byId.get(view.sort.columnId)?.sortValue
                ? view.sort
                : null,
    };
}
