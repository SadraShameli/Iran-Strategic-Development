'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { DataColumn } from '~/components/table/dataColumn';
import type { Translator } from '~/lib/i18n/Translator';

import { ProblemLocation } from '~/components/overview/ProblemLocation';
import { SEVERITY_ORDER, SeverityIcon } from '~/components/overview/severity';
import { DataTable } from '~/components/table/DataTable';
import { Badge } from '~/components/ui/badge';
import { Severity } from '~/lib/book/checks/Check';
import { CONTENT_DIRECTORY } from '~/lib/book/editing/contentPath';
import { type SnapshotCheck } from '~/lib/book/snapshot';
import {
    findingName,
    findingText,
    SEVERITY_NAME,
} from '~/lib/i18n/findingText';

interface FindingRow {
    readonly check: SnapshotCheck;
    readonly key: string;
    readonly name: string;
    readonly text: string;
}

const DEFAULT_SIZE = 10;

export function FindingsTable({
    findings,
}: Readonly<{ findings: readonly SnapshotCheck[] }>) {
    const t = useTranslations('checks');
    const rows = useMemo(() => rowsOf(findings, t), [findings, t]);
    const columns = useMemo(() => columnsFor(rows, t), [rows, t]);
    return (
        <DataTable
            columns={columns}
            defaultSize={DEFAULT_SIZE}
            label={t('book.title')}
            rowKey={({ key }) => key}
            rowProps={({ check }) => ({ 'data-severity': check.severity })}
            rows={rows}
            scope="checks"
            searchLabel={t('table.search')}
        />
    );
}

function columnsFor(
    rows: readonly FindingRow[],
    t: Translator<'checks'>,
): DataColumn<FindingRow>[] {
    const nameByCode = new Map(
        rows.map(({ check, name }) => [check.code, name]),
    );
    const files = new Set(rows.map(({ check }) => check.file));
    const severities = new Set(rows.map(({ check }) => check.severity));
    return [
        {
            cell: ({ check }) => <SeverityIcon severity={check.severity} />,
            className: 'w-0',
            filter: {
                allLabel: t('table.allSeverities'),
                label: t('table.severity'),
                options: Object.values(Severity)
                    .filter((severity) => severities.has(severity))
                    .map((severity) => ({
                        label: t(SEVERITY_NAME[severity]),
                        value: severity,
                    })),
                valueOf: ({ check }) => check.severity,
            },
            header: t('table.severity'),
            id: 'severity',
            sortValue: ({ check }) => SEVERITY_ORDER[check.severity],
        },
        {
            cell: ({ text }) => text,
            className: 'w-full min-w-72 whitespace-normal wrap-break-word',
            header: t('table.finding'),
            id: 'finding',
            searchText: ({ text }) => text,
            sortValue: ({ text }) => text,
        },
        {
            cell: ({ name }) => (
                <Badge className="font-normal" variant="outline">
                    {name}
                </Badge>
            ),
            filter: {
                allLabel: t('table.allNames'),
                label: t('table.name'),
                options: [...nameByCode].map(([value, label]) => ({
                    label,
                    value,
                })),
                valueOf: ({ check }) => check.code,
            },
            header: t('table.name'),
            id: 'name',
            searchText: ({ name }) => name,
            sortValue: ({ name }) => name,
        },
        {
            cell: ({ check }) => (
                <ProblemLocation file={check.file} line={check.line} />
            ),
            className: 'text-muted-foreground',
            filter: {
                allLabel: t('table.allFiles'),
                label: t('table.file'),
                options: [...files].map((file) => ({
                    label: <bdi dir="ltr">{pathInBook(file)}</bdi>,
                    value: file,
                })),
                valueOf: ({ check }) => check.file,
            },
            header: t('table.file'),
            id: 'file',
            searchText: ({ check }) => locationOf(check),
            sortValue: ({ check }) => locationOf(check),
        },
    ];
}

function locationOf({ file, line }: SnapshotCheck): string {
    return line === undefined ? file : `${file}:${String(line)}`;
}

function pathInBook(file: string): string {
    return file.replace(`${CONTENT_DIRECTORY}/`, '');
}

function rowsOf(
    findings: readonly SnapshotCheck[],
    t: Translator<'checks'>,
): FindingRow[] {
    return findings
        .map((check, index) => ({
            check,
            key: `${String(index)}-${check.code}-${check.file}`,
            name: findingName(check.code, t),
            text: findingText(check, t),
        }))
        .toSorted(
            (a, b) =>
                SEVERITY_ORDER[a.check.severity] -
                SEVERITY_ORDER[b.check.severity],
        );
}
