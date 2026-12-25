'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import type { ResearchHeading } from '~/lib/book/research/researchLayout';

import { Persian } from '~/components/book/Persian';
import { Button } from '~/components/ui/button';
import { useResearchRows } from '~/hooks/useResearchRows';
import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';

export interface ResearchTocProps {
    readonly activeIndex: number;
    readonly headings: readonly ResearchHeading[];
    readonly onSelect: (heading: ResearchHeading) => void;
}

const ROW_HEIGHT = 32;
const INDENT_REM = 0.75;
const DEEPEST_INDENT = 4;

export function ResearchToc({
    activeIndex,
    headings,
    onSelect,
}: ResearchTocProps) {
    const t = useTranslations('research.toc');
    const { onKeyDown, onRowFocus, rows, scroller, tabStop } = useResearchRows(
        headings.length,
        ROW_HEIGHT,
        activeIndex,
    );
    const direction =
        textDirection(headings.map(({ text }) => text).join('\n')) ??
        TextDirection.RightToLeft;
    return (
        <nav
            aria-label={t('label')}
            className="min-h-0 flex-1 overflow-y-auto px-2 py-3"
            dir={direction}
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
                            data-index={row.index}
                            key={row.key}
                            ref={rows.measureElement}
                            style={{ top: row.start }}
                        >
                            <Button
                                aria-current={isActive ? 'location' : undefined}
                                className={cn(
                                    'h-auto min-h-8 w-full justify-start px-2 py-1.5 text-start font-normal whitespace-normal text-muted-foreground',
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
                                <Persian
                                    className="min-w-0 wrap-anywhere"
                                    dir={
                                        textDirection(heading.text) ?? direction
                                    }
                                >
                                    {heading.text}
                                </Persian>
                            </Button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
