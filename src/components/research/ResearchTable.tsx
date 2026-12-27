import { cn } from 'cn';
import type { ReactNode } from 'react';
import { useMemo } from 'react';

import type { LineAnchor } from '~/components/research/ResearchMarkdown';
import { ContentLabel, SideScroller } from '~/components/research/SideScroller';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';
import { useBarsAbove } from '~/hooks/useBarsAbove';
import { columnWidths } from '~/lib/book/research/columnWidths';
import type {
    GroupKind,
    ResearchGroup,
} from '~/lib/book/research/researchLayout';

export interface ResearchTableProps {
    readonly anchor: (line: number) => LineAnchor;
    readonly renderCell: (source: string) => ReactNode;
    readonly table: Extract<ResearchGroup, { kind: GroupKind.Table }>;
}

const REM_PER_COLUMN = 13;
const OPENED_ROW =
    'in-data-opened:bg-linear-to-r in-data-opened:from-highlight/25 in-data-opened:to-highlight/25 in-data-opened:shadow-[inset_0_2px_var(--highlight),inset_0_-2px_var(--highlight)]';

export function ResearchTable({
    anchor,
    renderCell,
    table,
}: ResearchTableProps) {
    const widths = useMemo(() => columnWidths(table), [table]);
    const [head, underHead] = useBarsAbove();
    const alignment = (index: number) => {
        const side = table.alignments[index];
        return side ? { textAlign: side } : undefined;
    };
    return (
        <SideScroller
            className="mx-auto my-5 rounded-md"
            direction={table.direction}
            label={ContentLabel.Table}
            style={{
                maxWidth: `max(var(--container-text), ${String(table.header.length * REM_PER_COLUMN)}rem)`,
            }}
        >
            <Table className="w-full border-separate border-spacing-0 rounded-md border text-sm">
                <TableHeader ref={head}>
                    <TableRow {...anchor(table.line)}>
                        {table.header.map((cell, index) => (
                            <TableHead
                                className={cn(
                                    'sticky top-0 z-10 h-auto border-b bg-card px-3 py-2 font-semibold wrap-anywhere whitespace-normal text-foreground first:rounded-ss-md last:rounded-se-md',
                                    OPENED_ROW,
                                )}
                                key={`${String(index)}-${cell}`}
                                scope="col"
                                style={{
                                    ...alignment(index),
                                    minWidth: `${String(widths[index] ?? 0)}rem`,
                                }}
                            >
                                {renderCell(cell)}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody
                    className="[&>tr:last-child>td]:border-b-0"
                    style={underHead}
                >
                    {table.rows.map((row) => (
                        <TableRow key={row.line} {...anchor(row.line)}>
                            {row.cells.map((cell, index) => (
                                <TableCell
                                    className={cn(
                                        'border-b px-3 py-2 align-top leading-7 wrap-anywhere whitespace-normal',
                                        OPENED_ROW,
                                    )}
                                    key={`${String(index)}-${cell}`}
                                    style={alignment(index)}
                                >
                                    {renderCell(cell)}
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </SideScroller>
    );
}
