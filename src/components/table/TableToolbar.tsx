'use client';

import type { ReactNode, Ref, RefObject } from 'react';

import { cn } from 'cn';
import { ArrowDownIcon, ArrowUpIcon, SearchIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import type { DataColumn } from '~/components/table/dataColumn';
import type { TableSort, TableView } from '~/lib/table/tableView';

import { typedDirection } from '~/components/search/typedDirection';
import { Button } from '~/components/ui/button';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import { IconTooltip } from '~/components/ui/tooltip';
import { LONGEST_QUERY } from '~/lib/book/search/searchQuery';

export interface TableToolbarProps<Row> {
    readonly action?: ReactNode;
    readonly columns: readonly DataColumn<Row>[];
    readonly isCompact: boolean;
    readonly onChange: (patch: Partial<TableView>) => void;
    readonly ref: Ref<HTMLDivElement>;
    readonly searchLabel: string;
    readonly sort: null | TableSort;
    readonly view: TableView;
}

interface Choice {
    readonly label: ReactNode;
    readonly value: string;
}

const SEARCH_DELAY_MS = 200;
const EVERYTHING = '*';

export function TableToolbar<Row>({
    action,
    columns,
    isCompact,
    onChange,
    ref,
    searchLabel,
    sort,
    view,
}: TableToolbarProps<Row>) {
    const t = useTranslations('table');
    const inputRef = useRef<HTMLInputElement>(null);
    const filters = columns
        .flatMap(({ filter, id }) => (filter ? { ...filter, id } : []))
        .filter(({ id, options }) => options.length > 1 || view.filters[id]);
    return (
        <div
            className={cn(
                'flex flex-wrap items-center gap-2 px-(--card-spacing) py-3',
                !isCompact &&
                    'sticky top-(--table-top,var(--header-height)) z-5 bg-(--table-ground,var(--card))',
            )}
            data-slot="table-toolbar"
            ref={ref}
        >
            <div
                className={cn(
                    'flex min-w-[min(100%,11rem)] flex-1 items-center gap-2',
                    isCompact ? 'basis-full flex-wrap' : 'max-w-64',
                )}
            >
                <TableSearch
                    inputRef={inputRef}
                    label={searchLabel}
                    onCommit={(query) => {
                        onChange({ query });
                    }}
                    query={view.query}
                />
                {isCompact ? action : null}
            </div>
            {filters.map(({ allLabel, id, label, options }) => (
                <ToolbarChoice
                    everything={allLabel}
                    isCompact={isCompact}
                    key={id}
                    label={label}
                    onChoose={(value) => {
                        onChange({
                            filters: withFilter(view.filters, id, value),
                        });
                    }}
                    options={options}
                    value={view.filters[id]}
                />
            ))}
            {isCompact ? (
                <SortChoice columns={columns} onChange={onChange} sort={sort} />
            ) : null}
            {Object.keys(view.filters).length > 0 ? (
                <Button
                    className={cn(isCompact && 'basis-full')}
                    onClick={({ detail }) => {
                        onChange({ filters: {} });
                        if (detail === 0) inputRef.current?.focus();
                    }}
                    variant="ghost"
                >
                    <XIcon />
                    {t('reset')}
                </Button>
            ) : null}
            {!isCompact && action ? (
                <div className="ms-auto shrink-0">{action}</div>
            ) : null}
        </div>
    );
}

function SortChoice<Row>({
    columns,
    onChange,
    sort,
}: Readonly<{
    columns: readonly DataColumn<Row>[];
    onChange: (patch: Partial<TableView>) => void;
    sort: null | TableSort;
}>) {
    const t = useTranslations('table');
    const sortable = columns.filter(({ sortValue }) => sortValue);
    return (
        <div
            className={cn(
                'flex min-w-[min(100%,9.5rem)] flex-1 items-center gap-2',
                sort === null ? 'basis-[40%]' : 'basis-full',
            )}
        >
            <ToolbarChoice
                everything={t('usualOrder')}
                isCompact
                label={t('order')}
                onChoose={(columnId) => {
                    const column = sortable.find(({ id }) => id === columnId);
                    onChange({
                        sort: column
                            ? {
                                  columnId: column.id,
                                  isDescending: column.isLargestFirst ?? false,
                              }
                            : null,
                    });
                }}
                options={sortable.map(({ header, id }) => ({
                    label: header,
                    value: id,
                }))}
                value={sort?.columnId}
            />
            {sort === null ? null : (
                <IconTooltip label={t('reverse')}>
                    <Button
                        aria-label={t('reverse')}
                        onClick={() => {
                            onChange({
                                sort: {
                                    ...sort,
                                    isDescending: !sort.isDescending,
                                },
                            });
                        }}
                        size="icon"
                        variant="outline"
                    >
                        {sort.isDescending ? (
                            <ArrowDownIcon />
                        ) : (
                            <ArrowUpIcon />
                        )}
                    </Button>
                </IconTooltip>
            )}
        </div>
    );
}

function TableSearch({
    inputRef,
    label,
    onCommit,
    query,
}: Readonly<{
    inputRef: RefObject<HTMLInputElement | null>;
    label: string;
    onCommit: (query: string) => void;
    query: string;
}>) {
    const t = useTranslations('table');
    const [draft, setDraft] = useState(query);
    const [seen, setSeen] = useState(query);
    const [underway, setUnderway] = useState<readonly string[]>([]);
    if (seen !== query) {
        const arrived = underway.indexOf(query);
        setSeen(query);
        setUnderway(arrived === -1 ? [] : underway.slice(arrived + 1));
        if (arrived === -1) setDraft(query);
    }
    const wanted = draft.trim();
    const latest = underway.at(-1) ?? query;
    useEffect(() => {
        if (wanted === latest) return;
        const timer = setTimeout(() => {
            setUnderway((sent) => [...sent, wanted]);
            onCommit(wanted);
        }, SEARCH_DELAY_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [latest, onCommit, wanted]);
    return (
        <InputGroup className="min-w-28 flex-1 basis-32">
            <InputGroupInput
                aria-label={label}
                dir={typedDirection(draft)}
                maxLength={LONGEST_QUERY}
                onChange={(event) => {
                    setDraft(event.target.value);
                }}
                placeholder={label}
                ref={inputRef}
                value={draft}
            />
            <InputGroupAddon>
                <SearchIcon />
            </InputGroupAddon>
            {draft === '' ? null : (
                <InputGroupAddon align="inline-end">
                    <IconTooltip label={t('clear')}>
                        <InputGroupButton
                            aria-label={t('clear')}
                            onClick={() => {
                                setDraft('');
                                inputRef.current?.focus();
                            }}
                            size="icon-xs"
                        >
                            <XIcon />
                        </InputGroupButton>
                    </IconTooltip>
                </InputGroupAddon>
            )}
        </InputGroup>
    );
}

function ToolbarChoice({
    everything,
    isCompact,
    label,
    onChoose,
    options,
    value = EVERYTHING,
}: Readonly<{
    everything: string;
    isCompact: boolean;
    label: string;
    onChoose: (value: null | string) => void;
    options: readonly Choice[];
    value?: string | undefined;
}>) {
    return (
        <Select
            onValueChange={(chosen) => {
                onChoose(chosen === EVERYTHING ? null : chosen);
            }}
            value={value}
        >
            <SelectTrigger
                aria-label={label}
                className={cn(
                    isCompact
                        ? 'min-w-[min(100%,9.5rem)] flex-1 basis-[40%]'
                        : 'max-w-72',
                )}
                isWrapping
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" position="popper">
                <SelectItem value={EVERYTHING}>{everything}</SelectItem>
                <SelectSeparator />
                {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function withFilter(
    filters: TableView['filters'],
    id: string,
    value: null | string,
): TableView['filters'] {
    const others = Object.entries(filters).filter(([other]) => other !== id);
    return Object.fromEntries(
        value === null ? others : [...others, [id, value]],
    );
}
