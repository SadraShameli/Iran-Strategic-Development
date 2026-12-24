'use client';

import { cn } from 'cn';
import { SearchIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import type { ColumnFilter } from '~/components/table/dataColumn';
import type { TableView } from '~/lib/table/tableView';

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

export interface TableToolbarProps {
    readonly canReset: boolean;
    readonly className?: string;
    readonly filters: readonly ToolbarFilter[];
    readonly onChange: (patch: Partial<TableView>) => void;
    readonly onReset: () => void;
    readonly searchLabel: string;
    readonly view: TableView;
}

type ToolbarFilter = Pick<
    ColumnFilter<never>,
    'allLabel' | 'label' | 'options'
> & { readonly id: string };

const SEARCH_DELAY_MS = 200;
const EVERYTHING = '*';

export function TableToolbar({
    canReset,
    className,
    filters,
    onChange,
    onReset,
    searchLabel,
    view,
}: TableToolbarProps) {
    const t = useTranslations('table');
    return (
        <div
            className={cn(
                'flex flex-wrap items-center gap-2 px-(--card-spacing) pb-3',
                className,
            )}
            data-slot="table-toolbar"
        >
            <TableSearch
                label={searchLabel}
                onCommit={(query) => {
                    onChange({ query });
                }}
                query={view.query}
            />
            {filters
                .filter(
                    ({ id, options }) => options.length > 1 || view.filters[id],
                )
                .map(({ allLabel, id, label, options }) => (
                    <Select
                        key={id}
                        onValueChange={(value) => {
                            onChange({
                                filters: withFilter(view.filters, id, value),
                            });
                        }}
                        value={view.filters[id] ?? EVERYTHING}
                    >
                        <SelectTrigger
                            aria-label={label}
                            className="max-w-56 min-w-0 @max-md/table:max-w-none @max-md/table:flex-1"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="start" position="popper">
                            <SelectItem value={EVERYTHING}>
                                {allLabel}
                            </SelectItem>
                            <SelectSeparator />
                            {options.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    value={option.value}
                                >
                                    {option.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                ))}
            {canReset ? (
                <Button onClick={onReset} variant="ghost">
                    <XIcon />
                    {t('reset')}
                </Button>
            ) : null}
        </div>
    );
}

function TableSearch({
    label,
    onCommit,
    query,
}: Readonly<{
    label: string;
    onCommit: (query: string) => void;
    query: string;
}>) {
    const t = useTranslations('table');
    const [draft, setDraft] = useState(query);
    const [sent, setSent] = useState(query);
    const [seen, setSeen] = useState(query);
    if (seen !== query) {
        setSeen(query);
        if (query !== sent) {
            setSent(query);
            setDraft(query);
        }
    }
    useEffect(() => {
        if (draft === sent) return;
        const timer = setTimeout(() => {
            setSent(draft);
            onCommit(draft);
        }, SEARCH_DELAY_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [draft, onCommit, sent]);
    return (
        <InputGroup className="w-full @md/table:w-64">
            <InputGroupInput
                aria-label={label}
                dir={typedDirection(draft)}
                maxLength={200}
                onChange={(event) => {
                    setDraft(event.target.value);
                }}
                placeholder={label}
                value={draft}
            />
            <InputGroupAddon>
                <SearchIcon />
            </InputGroupAddon>
            {draft === '' ? null : (
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        aria-label={t('clear')}
                        onClick={() => {
                            setDraft('');
                        }}
                        size="icon-xs"
                    >
                        <XIcon />
                    </InputGroupButton>
                </InputGroupAddon>
            )}
        </InputGroup>
    );
}

function withFilter(
    filters: TableView['filters'],
    id: string,
    value: string,
): TableView['filters'] {
    const others = Object.entries(filters).filter(([other]) => other !== id);
    return Object.fromEntries(
        value === EVERYTHING ? others : [...others, [id, value]],
    );
}
