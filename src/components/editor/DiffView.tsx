'use client';

import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, type HTMLAttributes, useMemo, useState } from 'react';

import { changeText } from '~/components/editor/changeText';
import { scrollRegion } from '~/components/research/scrollRegion';
import { ScrollArea } from '~/components/ui/scroll-area';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { useIsScreen } from '~/hooks/useIsScreen';
import {
    collapseUnchanged,
    type DiffLine,
    DiffLineKind,
    type DiffRow,
    diffStats,
    type HiddenLines,
    inlineDiff,
    sideBySideDiff,
} from '~/lib/book/editing/diffRows';
import { useDirection } from '~/lib/i18n/useDirection';
import { useFormat } from '~/lib/i18n/useFormat';

enum DiffLayout {
    Inline = 'inline',
    SideBySide = 'side-by-side',
}

export interface DiffViewProps extends Omit<Compared, 'reading'> {
    readonly className?: string;
    readonly isBookOrder?: boolean | undefined;
}

interface Compared {
    readonly after: string;
    readonly afterLabel: string;
    readonly before: string;
    readonly beforeLabel: string;
    readonly reading: Reading;
}

type Reading = Pick<HTMLAttributes<HTMLElement>, 'dir' | 'lang'>;

const PERSIAN_TEXT: Reading = { dir: 'rtl', lang: 'fa' };
const BOOK_ORDER: Reading = { dir: 'ltr' };
const CONTEXT_LINES = 3;
const NARROW = '(width < 48rem)';
const LAYOUTS = new Set<string>(Object.values(DiffLayout));

const KIND_TONE: Record<DiffLineKind, string> = {
    [DiffLineKind.Added]: 'bg-success/10',
    [DiffLineKind.Removed]: 'bg-destructive/10',
    [DiffLineKind.Same]: '',
};

const KIND_SIGN: Record<DiffLineKind, string> = {
    [DiffLineKind.Added]: '+',
    [DiffLineKind.Removed]: '−',
    [DiffLineKind.Same]: '',
};

const MARK_TONE: Record<DiffLineKind, string> = {
    [DiffLineKind.Added]: 'bg-success/25',
    [DiffLineKind.Removed]: 'bg-destructive/25',
    [DiffLineKind.Same]: '',
};

export function DiffView({
    after,
    afterLabel,
    before,
    beforeLabel,
    className,
    isBookOrder = false,
}: DiffViewProps) {
    const reading = isBookOrder ? BOOK_ORDER : PERSIAN_TEXT;
    const format = useFormat();
    const t = useTranslations('editor.diff');
    const [chosen, setChosen] = useState<DiffLayout | null>(null);
    const isNarrow = useIsScreen(NARROW);
    const layout =
        chosen ?? (isNarrow ? DiffLayout.Inline : DiffLayout.SideBySide);
    const stats = useMemo(() => diffStats(before, after), [after, before]);
    const isSame = before.trimEnd() === after.trimEnd();
    return (
        <div className={cn('flex min-h-0 flex-col gap-3', className)}>
            <div className="flex flex-wrap items-center gap-2">
                <ToggleGroup
                    aria-label={t('layout')}
                    onValueChange={(value) => {
                        if (isDiffLayout(value)) setChosen(value);
                    }}
                    size="sm"
                    type="single"
                    value={layout}
                    variant="outline"
                >
                    <ToggleGroupItem
                        aria-label={t('sideBySide')}
                        className="px-3 dark:data-[state=on]:bg-accent"
                        value={DiffLayout.SideBySide}
                    >
                        {t('sideBySide')}
                    </ToggleGroupItem>
                    <ToggleGroupItem
                        aria-label={t('inline')}
                        className="px-3 dark:data-[state=on]:bg-accent"
                        value={DiffLayout.Inline}
                    >
                        {t('inline')}
                    </ToggleGroupItem>
                </ToggleGroup>
                {isSame ? null : (
                    <span className="text-sm text-muted-foreground">
                        {changeText(stats, t, format)}
                    </span>
                )}
            </div>
            {isSame ? (
                <p className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    {t('same')}
                </p>
            ) : (
                <ScrollArea
                    className="min-h-0 flex-1 rounded-md border"
                    viewport={scrollRegion(t('label'))}
                >
                    {layout === DiffLayout.SideBySide ? (
                        <SideBySide
                            after={after}
                            afterLabel={afterLabel}
                            before={before}
                            beforeLabel={beforeLabel}
                            reading={reading}
                        />
                    ) : (
                        <Inline
                            after={after}
                            afterLabel={afterLabel}
                            before={before}
                            beforeLabel={beforeLabel}
                            reading={reading}
                        />
                    )}
                </ScrollArea>
            )}
        </div>
    );
}

function ColumnName({
    kind,
    label,
}: Readonly<{ kind: DiffLineKind; label: string }>) {
    const direction = useDirection();
    const locale = useLocale();
    return (
        <span
            className="flex min-w-0 items-start gap-2 px-3 py-1.5 font-sans text-xs/5 font-medium text-muted-foreground"
            data-slot="diff-name"
            dir={direction}
            lang={locale}
        >
            <span
                aria-hidden
                className={cn(
                    'inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-foreground',
                    MARK_TONE[kind],
                )}
            >
                {KIND_SIGN[kind]}
            </span>
            {label}
        </span>
    );
}

function Hidden({ count }: Readonly<{ count: number }>) {
    const direction = useDirection();
    const format = useFormat();
    const locale = useLocale();
    const t = useTranslations('editor.diff');
    return (
        <span
            className="block bg-muted/50 px-3 py-1 text-center font-sans text-xs text-muted-foreground"
            dir={direction}
            lang={locale}
        >
            {t('hidden', { count, lines: format.count(count) })}
        </span>
    );
}

function Inline({ after, afterLabel, before, beforeLabel, reading }: Compared) {
    const rows = useMemo(
        () => collapseUnchanged(inlineDiff(before, after), CONTEXT_LINES),
        [after, before],
    );
    return (
        <div data-slot="diff-table" {...reading}>
            <span className="sticky top-0 z-10 flex flex-col border-b bg-background py-0.5">
                <ColumnName kind={DiffLineKind.Removed} label={beforeLabel} />
                <ColumnName kind={DiffLineKind.Added} label={afterLabel} />
            </span>
            {rows.map((row, index) =>
                isHidden(row) ? (
                    <Hidden
                        count={row.hidden}
                        key={`hidden-${String(index)}`}
                    />
                ) : (
                    <LineCell
                        key={`${row.kind}-${String(row.number)}-${String(index)}`}
                        line={row}
                        side="after"
                    />
                ),
            )}
        </div>
    );
}

function isDiffLayout(value: string): value is DiffLayout {
    return LAYOUTS.has(value);
}

function isHidden(row: DiffLine | DiffRow | HiddenLines): row is HiddenLines {
    return 'hidden' in row;
}

function LineCell({
    line,
    side,
}: Readonly<{ line: DiffLine | null; side: 'after' | 'before' }>) {
    const format = useFormat();
    if (!line) return <span className="bg-muted/30" />;
    return (
        <span
            className={cn(
                'flex min-w-0 gap-2 px-3 py-0.5 font-persian text-sm/7',
                KIND_TONE[line.kind],
            )}
            data-kind={line.kind}
            data-side={side}
        >
            <span
                className="w-8 shrink-0 text-end font-sans text-xs/7 text-muted-foreground tabular-nums"
                data-slot="diff-number"
            >
                {format.number(line.number)}
            </span>
            <span
                aria-hidden
                className="w-2 shrink-0 font-sans text-muted-foreground"
            >
                {KIND_SIGN[line.kind]}
            </span>
            <span
                className="min-w-0 flex-1 wrap-break-word whitespace-pre-wrap"
                data-slot="diff-text"
            >
                {line.segments.map((segment, index) =>
                    segment.isChanged ? (
                        <mark
                            className={cn(
                                'rounded-sm text-foreground',
                                MARK_TONE[line.kind],
                            )}
                            key={`${String(index)}-changed`}
                        >
                            {segment.text}
                        </mark>
                    ) : (
                        <Fragment key={`${String(index)}-same`}>
                            {segment.text}
                        </Fragment>
                    ),
                )}
            </span>
        </span>
    );
}

function SideBySide({
    after,
    afterLabel,
    before,
    beforeLabel,
    reading,
}: Compared) {
    const rows = useMemo(
        () => collapseUnchanged(sideBySideDiff(before, after), CONTEXT_LINES),
        [after, before],
    );
    return (
        <div
            className="grid grid-cols-2 divide-x divide-x-reverse"
            data-slot="diff-table"
            {...reading}
        >
            <span className="sticky top-0 z-10 border-b bg-background">
                <ColumnName kind={DiffLineKind.Removed} label={beforeLabel} />
            </span>
            <span className="sticky top-0 z-10 border-b bg-background">
                <ColumnName kind={DiffLineKind.Added} label={afterLabel} />
            </span>
            {rows.map((row, index) =>
                isHidden(row) ? (
                    <span
                        className="col-span-2"
                        key={`hidden-${String(index)}`}
                    >
                        <Hidden count={row.hidden} />
                    </span>
                ) : (
                    <Fragment key={`row-${String(index)}`}>
                        <LineCell line={row.before} side="before" />
                        <LineCell line={row.after} side="after" />
                    </Fragment>
                ),
            )}
        </div>
    );
}
