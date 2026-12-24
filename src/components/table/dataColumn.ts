import type { ReactNode } from 'react';

export interface ColumnFilter<Row> {
    readonly allLabel: string;
    readonly label: string;
    readonly options: readonly FilterOption[];
    readonly valueOf: (row: Row) => string;
}

export interface DataColumn<Row> {
    readonly cell: (row: Row) => ReactNode;
    readonly className?: string;
    readonly filter?: ColumnFilter<Row>;
    readonly header: string;
    readonly id: string;
    readonly isHeaderHidden?: boolean;
    readonly isNumeric?: boolean;
    readonly searchText?: (row: Row) => string;
    readonly sortValue?: (row: Row) => number | string;
}

interface FilterOption {
    readonly label: ReactNode;
    readonly value: string;
}
