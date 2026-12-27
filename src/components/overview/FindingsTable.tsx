'use client';

import { useMemo } from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import { ProblemLocation } from '~/components/overview/ProblemLocation';
import { SEVERITY_ORDER, SeverityLabel } from '~/components/overview/severity';
import type { DataColumn } from '~/components/table/dataColumn';
import { DataTable } from '~/components/table/DataTable';
import { RowDetails } from '~/components/table/TitleCell';
import { Badge } from '~/components/ui/badge';
import { usePlaceLanguage } from '~/hooks/usePlaceLanguage';
import { Severity } from '~/lib/book/checks/Check';
import { entryOfFile } from '~/lib/book/editing/editTargets';
import { EntryKind, type SnapshotCheck } from '~/lib/book/snapshot';
import { withoutDirectionMarks } from '~/lib/i18n/bidi';
import {
    findingName,
    findingText,
    SEVERITY_NAME,
} from '~/lib/i18n/findingText';
import {
    type PlacedBook,
    type PlaceLanguage,
    placeName,
    placeOrder,
    placeText,
} from '~/lib/i18n/placeText';
import { TableLayout } from '~/lib/table/tableLayout';

interface FindingRow {
    readonly check: SnapshotCheck;
    readonly key: string;
    readonly name: string;
    readonly place: string;
    readonly text: string;
}

const DEFAULT_SIZE = 10;
const LONGEST_TEXT = 1_000_000;

export function FindingsTable({
    book,
    findings,
}: Readonly<{ book: PlacedBook; findings: readonly SnapshotCheck[] }>) {
    const language = usePlaceLanguage();
    const { t } = language;
    const rows = useMemo(
        () => rowsOf(findings, book, language),
        [book, findings, language],
    );
    const columns = useMemo(
        () => columnsFor(rows, book, language),
        [book, language, rows],
    );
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
    book: PlacedBook,
    language: PlaceLanguage,
): DataColumn<FindingRow>[] {
    const { t } = language;
    const nameByCode = new Map(
        rows.map(({ check, name }) => [check.code, name]),
    );
    const files = new Set(rows.map(({ check }) => check.file));
    const severities = new Set(rows.map(({ check }) => check.severity));
    return [
        {
            cell: ({ check }) => <SeverityLabel severity={check.severity} />,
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
            from: TableLayout.Medium,
            header: t('table.severity'),
            id: 'severity',
            sortValue: ({ check }) => SEVERITY_ORDER[check.severity],
            width: 'w-40',
        },
        {
            cell: ({ check, name, text }, { layout }) => (
                <div className="flex flex-col gap-0.5">
                    <MarkedText text={text} />
                    {layout < TableLayout.Wide ? (
                        <RowDetails>
                            {layout === TableLayout.Compact ? (
                                <>
                                    <SeverityLabel severity={check.severity} />
                                    <ProblemLocation
                                        book={book}
                                        place={check}
                                    />
                                </>
                            ) : null}
                            <span>{name}</span>
                        </RowDetails>
                    ) : null}
                </div>
            ),
            header: t('table.finding'),
            id: 'finding',
            isMain: true,
            searchText: ({ text }) => withoutDirectionMarks(text),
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
            from: TableLayout.Wide,
            header: t('table.name'),
            id: 'name',
            searchText: ({ name }) => name,
            sortValue: ({ name }) => name,
            width: 'w-56',
        },
        {
            cell: ({ check }) => (
                <div className="whitespace-normal text-muted-foreground">
                    <ProblemLocation book={book} place={check} />
                </div>
            ),
            filter: {
                allLabel: t('table.allFiles'),
                label: t('table.file'),
                options: [...files]
                    .toSorted(
                        (a, b) => placeOrder(a, book) - placeOrder(b, book),
                    )
                    .map((file) => ({
                        label: (
                            <MarkedText
                                text={placeChoice(file, book, language)}
                            />
                        ),
                        value: file,
                    })),
                valueOf: ({ check }) => check.file,
            },
            from: TableLayout.Medium,
            header: t('table.file'),
            id: 'file',
            searchNumber: ({ check }) => check.line,
            searchText: ({ place }) => place,
            sortValue: ({ check }) =>
                placeOrder(check.file, book) * LONGEST_TEXT + (check.line ?? 0),
            width: 'w-48',
        },
    ];
}

function placeChoice(
    file: string,
    book: PlacedBook,
    language: PlaceLanguage,
): string {
    const name = placeName(file, book, language);
    const found = entryOfFile(book, file);
    return found?.kind === EntryKind.Chapter && found.entry.title
        ? language.t('place.chapterTitle', {
              place: name,
              title: found.entry.title,
          })
        : name;
}

function rowsOf(
    findings: readonly SnapshotCheck[],
    book: PlacedBook,
    language: PlaceLanguage,
): FindingRow[] {
    return findings
        .map((check, index) => ({
            check,
            key: `${String(index)}-${check.code}-${check.file}`,
            name: findingName(check.code, language.t),
            place: withoutDirectionMarks(placeText(check, book, language)),
            text: findingText(check, language.t, book),
        }))
        .toSorted(
            (a, b) =>
                SEVERITY_ORDER[a.check.severity] -
                SEVERITY_ORDER[b.check.severity],
        );
}
