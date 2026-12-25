'use client';

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Button } from '~/components/ui/button';
import {
    Pagination,
    PaginationContent,
    PaginationItem,
} from '~/components/ui/pagination';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import { IconTooltip } from '~/components/ui/tooltip';
import { useFormat } from '~/lib/i18n/useFormat';
import {
    PAGE_SIZES,
    pageCount,
    pagerNumbers,
    type TableView,
} from '~/lib/table/tableView';

export interface TablePagerProps {
    readonly isCompact: boolean;
    readonly label: string;
    readonly onChange: (patch: Partial<TableView>) => void;
    readonly page: number;
    readonly size: number;
    readonly total: number;
}

export function TablePager({
    isCompact,
    label,
    onChange,
    page,
    size,
    total,
}: TablePagerProps) {
    const t = useTranslations('table');
    const format = useFormat();
    const sizeLabel = useId();
    const pages = pageCount(total, size);
    const goTo = (next: number) => () => {
        onChange({ page: next });
    };
    return (
        <div
            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-(--card-spacing) py-2.5 text-sm text-muted-foreground"
            data-slot="table-pager"
        >
            <span aria-live="polite" className="me-auto tabular-nums">
                {t('showing', {
                    range: format.countRange({
                        end: Math.min(total, page * size),
                        start: (page - 1) * size + 1,
                    }),
                    total: format.count(total),
                })}
            </span>
            <div className="flex items-center gap-2">
                <span id={sizeLabel}>{t('rowsPerPage')}</span>
                <Select
                    onValueChange={(value) => {
                        onChange({ size: Number(value) });
                    }}
                    value={String(size)}
                >
                    <SelectTrigger
                        aria-labelledby={sizeLabel}
                        className="text-foreground tabular-nums"
                        size="sm"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end" position="popper">
                        {PAGE_SIZES.map((option) => (
                            <SelectItem key={option} value={String(option)}>
                                {format.number(option)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <Pagination
                aria-label={t('pages', { table: label })}
                className="mx-0 w-auto"
            >
                <PaginationContent>
                    <PaginationItem>
                        <IconTooltip label={t('previous')}>
                            <Button
                                aria-label={t('previous')}
                                disabled={page <= 1}
                                onClick={goTo(page - 1)}
                                size="icon-sm"
                                variant="outline"
                            >
                                <ChevronLeftIcon className="rtl:rotate-180" />
                            </Button>
                        </IconTooltip>
                    </PaginationItem>
                    {pagerNumbers(page, pages, isCompact).map((number) => (
                        <PaginationItem key={number}>
                            <Button
                                aria-current={
                                    number === page ? 'page' : undefined
                                }
                                aria-label={t('page', {
                                    page: format.number(number),
                                })}
                                className="tabular-nums aria-[current=page]:bg-accent aria-[current=page]:text-foreground"
                                onClick={goTo(number)}
                                size="icon-sm"
                                variant="ghost"
                            >
                                {format.number(number)}
                            </Button>
                        </PaginationItem>
                    ))}
                    <PaginationItem>
                        <IconTooltip label={t('next')}>
                            <Button
                                aria-label={t('next')}
                                disabled={page >= pages}
                                onClick={goTo(page + 1)}
                                size="icon-sm"
                                variant="outline"
                            >
                                <ChevronRightIcon className="rtl:rotate-180" />
                            </Button>
                        </IconTooltip>
                    </PaginationItem>
                </PaginationContent>
            </Pagination>
        </div>
    );
}
