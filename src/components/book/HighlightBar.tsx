'use client';

import {
    ChevronDownIcon,
    ChevronUpIcon,
    HighlighterIcon,
    XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { ControlButton } from '~/components/book/ControlButton';
import { Persian } from '~/components/book/Persian';
import { ButtonGroup, ButtonGroupText } from '~/components/ui/button-group';
import { Spinner } from '~/components/ui/spinner';
import { HighlightStatus } from '~/hooks/useHighlight';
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
            className="max-w-full rounded-md bg-background shadow-lg"
            role="toolbar"
        >
            <ButtonGroupText className="h-7 min-w-0 gap-2 bg-background px-3 font-normal">
                {status === HighlightStatus.Loading ? (
                    <Spinner className="size-3.5 text-muted-foreground" />
                ) : (
                    <HighlighterIcon
                        aria-hidden
                        className="size-3.5 text-muted-foreground"
                    />
                )}
                <Persian className="max-w-40 truncate rounded-sm bg-highlight px-1.5 font-medium text-highlight-foreground">
                    {query}
                </Persian>
                <span
                    aria-live="polite"
                    className="whitespace-nowrap text-muted-foreground tabular-nums"
                >
                    {progressLabel(status, count, index, t, format)}
                </span>
            </ButtonGroupText>
            <ControlButton
                disabled={!isStepping}
                icon={ChevronUpIcon}
                label={t('highlight.previous')}
                onClick={onPrevious}
            />
            <ControlButton
                disabled={!isStepping}
                icon={ChevronDownIcon}
                label={t('highlight.next')}
                onClick={onNext}
            />
            <ControlButton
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
