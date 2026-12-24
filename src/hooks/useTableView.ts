'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import {
    parseTableView,
    type TableView,
    writeTableView,
} from '~/lib/table/tableView';

export interface TableControls {
    readonly change: (patch: Partial<TableView>) => void;
    readonly view: TableView;
}

export function useTableView(
    scope: string,
    defaultSize: number,
): TableControls {
    const params = useSearchParams();
    const view = useMemo(
        () => parseTableView(params, scope, defaultSize),
        [defaultSize, params, scope],
    );
    const change = useCallback(
        (patch: Partial<TableView>) => {
            const { hash, pathname, search } = globalThis.location;
            const current = new URLSearchParams(search);
            const next = writeTableView(
                {
                    ...parseTableView(current, scope, defaultSize),
                    page: 1,
                    ...patch,
                },
                current,
                scope,
                defaultSize,
            ).toString();
            globalThis.history.replaceState(
                null,
                '',
                `${pathname}${next === '' ? '' : `?${next}`}${hash}`,
            );
        },
        [defaultSize, scope],
    );
    return { change, view };
}
