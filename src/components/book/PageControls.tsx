'use client';

import {
    ChevronDownIcon,
    ChevronsDownIcon,
    ChevronsUpIcon,
    ChevronUpIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useState } from 'react';

import { parsePageInput } from '~/components/book/bookLocation';
import { ControlButton } from '~/components/book/ControlButton';
import { ViewerTool } from '~/components/book/viewerOptions';
import { ButtonGroup, ButtonGroupText } from '~/components/ui/button-group';
import { Input } from '~/components/ui/input';
import { useFormat } from '~/lib/i18n/useFormat';

export interface PageControlsProps {
    readonly disabled: boolean;
    readonly onGoTo: (page: number) => void;
    readonly onNext: () => void;
    readonly onNextChapter: (() => void) | null;
    readonly onPrevious: () => void;
    readonly onPreviousChapter: (() => void) | null;
    readonly page: number;
    readonly pageCount: number;
}

export function PageControls({
    disabled,
    onGoTo,
    onNext,
    onNextChapter,
    onPrevious,
    onPreviousChapter,
    page,
    pageCount,
}: PageControlsProps) {
    const t = useTranslations('book');
    const format = useFormat();
    const [draft, setDraft] = useState<null | string>(null);
    const [invalid, setInvalid] = useState(false);

    const commit = (input: HTMLInputElement) => {
        if (draft === null) return;
        const target = parsePageInput(draft, pageCount);
        setDraft(null);
        setInvalid(target === null);
        if (target === null) return;
        onGoTo(target);
        input.blur();
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            commit(event.currentTarget);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            setDraft(null);
            setInvalid(false);
        }
    };

    return (
        <ButtonGroup aria-label={t('pages.label')}>
            <ControlButton
                className="hidden @xl:inline-flex"
                disabled={disabled}
                icon={ChevronsUpIcon}
                label={t('pages.previousChapter')}
                onClick={onPreviousChapter}
                shortcut="Shift+ArrowRight"
                tool={ViewerTool.Chapters}
            />
            <ControlButton
                className="@max-xl:rounded-s-md! @max-xl:border-s!"
                disabled={disabled || page <= 1}
                icon={ChevronUpIcon}
                label={t('pages.previous')}
                onClick={onPrevious}
                shortcut="ArrowRight"
            />
            <Input
                aria-invalid={invalid}
                aria-label={t('pages.number')}
                className="h-7 w-9 px-0 text-center tabular-nums @md:w-14 @md:px-1"
                disabled={disabled}
                inputMode="numeric"
                onBlur={() => {
                    setDraft(null);
                }}
                onChange={(event) => {
                    setDraft(event.target.value);
                    setInvalid(false);
                }}
                onKeyDown={onKeyDown}
                value={draft ?? format.number(page)}
            />
            <ButtonGroupText className="h-7 bg-transparent px-1 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums @min-[22rem]:px-1.5 @min-[22rem]:text-[0.8rem] @md:px-2.5">
                {t('pages.total', { total: format.number(pageCount) })}
            </ButtonGroupText>
            <ControlButton
                className="@max-xl:rounded-e-md!"
                disabled={disabled || page >= pageCount}
                icon={ChevronDownIcon}
                label={t('pages.next')}
                onClick={onNext}
                shortcut="ArrowLeft"
            />
            <ControlButton
                className="hidden @xl:inline-flex"
                disabled={disabled}
                icon={ChevronsDownIcon}
                label={t('pages.nextChapter')}
                onClick={onNextChapter}
                shortcut="Shift+ArrowLeft"
                tool={ViewerTool.Chapters}
            />
        </ButtonGroup>
    );
}
