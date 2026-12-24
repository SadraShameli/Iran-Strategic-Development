'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import type { ResearchHeading } from '~/lib/book/research/researchLayout';

import { Persian } from '~/components/book/Persian';
import { Button } from '~/components/ui/button';
import { useResearchRows } from '~/hooks/useResearchRows';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ResearchTocProps {
    readonly activeIndex: null | number;
    readonly headings: readonly ResearchHeading[];
    readonly onSelect: (heading: ResearchHeading) => void;
}

const ROW_HEIGHT = 30;
const INDENT_REM = 0.75;
const DEEPEST_INDENT = 4;

export function ResearchToc({
    activeIndex,
    headings,
    onSelect,
}: ResearchTocProps) {
    const t = useTranslations('research.toc');
    const format = useFormat();
    const { onKeyDown, onRowFocus, rows, scroller, tabStop } = useResearchRows(
        headings.length,
        ROW_HEIGHT,
        activeIndex,
    );
    return (
        <nav aria-label={t('label')} className="flex min-h-0 flex-1 flex-col">
            <p className="flex h-12 shrink-0 items-center border-b px-3 text-xs font-medium text-muted-foreground">
                {t('title', { count: format.count(headings.length) })}
            </p>
            <div
                className="mt-3 min-h-0 flex-1 overflow-y-auto px-1 pb-3"
                ref={scroller}
            >
                <ul
                    aria-label={t('headings')}
                    className="relative"
                    style={{ height: rows.getTotalSize() }}
                >
                    {rows.getVirtualItems().map((row) => {
                        const heading = headings[row.index];
                        if (!heading) return null;
                        const isActive = row.index === activeIndex;
                        return (
                            <li
                                className="absolute inset-x-0"
                                key={row.key}
                                style={{ height: row.size, top: row.start }}
                            >
                                <Button
                                    aria-current={
                                        isActive ? 'location' : undefined
                                    }
                                    className={cn(
                                        'size-full justify-start overflow-hidden px-2 font-normal text-muted-foreground',
                                        isActive &&
                                            'bg-accent font-medium text-foreground',
                                    )}
                                    data-row={row.index}
                                    onClick={() => {
                                        onSelect(heading);
                                    }}
                                    onFocus={() => {
                                        onRowFocus(row.index);
                                    }}
                                    onKeyDown={onKeyDown}
                                    size="sm"
                                    style={{
                                        paddingInlineStart: `${String(0.5 + Math.min(heading.level - 1, DEEPEST_INDENT) * INDENT_REM)}rem`,
                                    }}
                                    tabIndex={row.index === tabStop ? 0 : -1}
                                    variant="ghost"
                                >
                                    <Persian className="truncate">
                                        {heading.text || '…'}
                                    </Persian>
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </nav>
    );
}
