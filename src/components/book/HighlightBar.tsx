'use client';

import { cn } from 'cn';
import {
    ChevronDownIcon,
    ChevronUpIcon,
    HighlighterIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BookText } from '~/components/book/BookText';
import { ControlButton } from '~/components/toolbar/ControlButton';
import { ButtonGroup, ButtonGroupText } from '~/components/ui/button-group';
import { Spinner } from '~/components/ui/spinner';
import { HighlightStatus } from '~/hooks/useHighlight';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';
import { useFormat } from '~/lib/i18n/useFormat';

export interface HighlightBarProps {
    readonly count: number;
    readonly index: null | number;
    readonly onClear: () => void;
    readonly onNext: () => void;
    readonly onPrevious: () => void;
    readonly query: string;
    readonly status: HighlightStatus;
}

export function HighlightBar({
    count,
    index,
    onClear,
    onNext,
    onPrevious,
    query,
    status,
}: HighlightBarProps) {
    const t = useTranslations('book');
    const format = useFormat();
    const isStepping = count > 0;
    return (
        <ButtonGroup
            aria-label={t('highlight.label')}
            className="min-w-0"
            role="toolbar"
        >
            <ButtonGroupText className="min-w-0 gap-2 px-3 py-1 font-normal pointer-coarse:px-2">
                {status === HighlightStatus.Loading ? (
                    <Spinner className="size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                    <HighlighterIcon
                        aria-hidden
                        className="size-3.5 shrink-0 text-muted-foreground max-sm:hidden"
                    />
                )}
                <BookText
                    className="max-w-40 truncate rounded-sm bg-highlight px-1.5 font-medium text-highlight-foreground pointer-coarse:min-w-min pointer-coarse:whitespace-normal"
                    text={query}
                />
                <span
                    aria-live="polite"
                    className={cn(
                        'text-muted-foreground tabular-nums',
                        isStepping && 'whitespace-nowrap',
                    )}
                >
                    {progressLabel(status, count, index, t, format)}
                </span>
            </ButtonGroupText>
            {isStepping ? (
                <>
                    <ControlButton
                        className="h-auto"
                        disabled={false}
                        icon={ChevronUpIcon}
                        label={t('highlight.previous')}
                        onClick={onPrevious}
                    />
                    <ControlButton
                        className="h-auto"
                        disabled={false}
                        icon={ChevronDownIcon}
                        label={t('highlight.next')}
                        onClick={onNext}
                    />
                </>
            ) : null}
            <ControlButton
                className="h-auto"
                disabled={false}
                icon={XIcon}
                label={t('highlight.clear')}
                onClick={onClear}
            />
        </ButtonGroup>
    );
}

function progressLabel(
    status: HighlightStatus,
    count: number,
    index: null | number,
    t: Translator<'book'>,
    format: LocaleFormat,
): string {
    if (status === HighlightStatus.Unavailable)
        return t('highlight.unavailable');
    if (status === HighlightStatus.TooMany) return t('highlight.tooMany');
    if (count === 0 && status === HighlightStatus.Loading)
        return t('highlight.loading');
    if (count === 0) return t('highlight.none');
    const total = format.number(count);
    return index === null
        ? t('highlight.matches', { count, value: total })
        : t('highlight.position', {
              index: format.number(index + 1),
              total,
          });
}
