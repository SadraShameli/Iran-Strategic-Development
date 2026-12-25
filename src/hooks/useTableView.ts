'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { replaceAddress } from '~/lib/history/historyEntry';
import {
    parseTableView,
    type TableView,
    writeTableView,
} from '~/lib/table/tableView';

export interface TableControls {
    readonly change: (patch: Partial<TableView>) => void;
    readonly view: TableView;
}

const ENCODED_SLASH = '%2F';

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
            )
                .toString()
                .replaceAll(ENCODED_SLASH, '/');
            replaceAddress(
                `${pathname}${next === '' ? '' : `?${next}`}${hash}`,
                { forget: scope },
            );
        },
        [defaultSize, scope],
    );
    return { change, view };
}
