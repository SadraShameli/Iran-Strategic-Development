import type { ReactNode } from 'react';

import type { TableLayout } from '~/lib/table/tableLayout';

export interface CellPlace {
    readonly isGrouped: boolean;
    readonly layout: TableLayout;
}

export interface DataColumn<Row> {
    readonly cell: (row: Row, place: CellPlace) => ReactNode;
    readonly filter?: ColumnFilter<Row>;
    readonly from?: TableLayout;
    readonly header: string;
    readonly id: string;
    readonly isHeaderHidden?: boolean;
    readonly isLargestFirst?: boolean;
    readonly isMain?: boolean;
    readonly isNumeric?: boolean;
    readonly searchNumber?: (row: Row) => number | undefined;
    readonly searchText?: (row: Row) => string;
    readonly sortValue?: (row: Row) => number | string | undefined;
    readonly width?: string;
}

interface ColumnFilter<Row> {
    readonly allLabel: string;
    readonly label: string;
    readonly options: readonly FilterOption[];
    readonly valueOf: (row: Row) => string;
}

interface FilterOption {
    readonly label: ReactNode;
    readonly value: string;
}
