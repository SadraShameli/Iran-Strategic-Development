'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useEffect, useId, useState } from 'react';

import type { ViewMode } from '~/components/book/viewer/types';

import { parsePageInput } from '~/components/book/bookLocation';
import { usePageSteps } from '~/components/book/usePageSteps';
import {
    END_WITHOUT_CHAPTERS,
    START_WITHOUT_CHAPTERS,
    TOOL_PLACE,
    ViewerTool,
} from '~/components/book/viewerOptions';
import { ControlButton } from '~/components/toolbar/ControlButton';
import { ButtonGroup, ButtonGroupText } from '~/components/ui/button-group';
import { Input } from '~/components/ui/input';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '~/components/ui/popover';
import { Skeleton } from '~/components/ui/skeleton';
import { useFormat } from '~/lib/i18n/useFormat';

export interface PageControlsProps {
    readonly disabled: boolean;
    readonly mode: ViewMode;
    readonly onGoTo: (page: number) => void;
    readonly onNext: () => void;
    readonly onNextChapter: (() => void) | null;
    readonly onPrevious: () => void;
    readonly onPreviousChapter: (() => void) | null;
    readonly page: number;
    readonly pageCount: number;
}

const NOTICE_MS = 6000;

export function PageControls({
    disabled,
    mode,
    onGoTo,
    onNext,
    onNextChapter,
    onPrevious,
    onPreviousChapter,
    page,
    pageCount,
}: PageControlsProps) {
    const t = useTranslations('book');
    const { icons, startsWithNext } = usePageSteps(mode);
    const chapterPlace = TOOL_PLACE[ViewerTool.Chapters];
    const nextChapter = (
        <ControlButton
            className={chapterPlace}
            disabled={disabled}
            icon={icons.nextChapter}
            label={t('pages.nextChapter')}
            onClick={onNextChapter}
            shortcut="Shift+ArrowLeft"
            tool={ViewerTool.Chapters}
        />
    );
    const previousChapter = (
        <ControlButton
            className={chapterPlace}
            disabled={disabled}
            icon={icons.previousChapter}
            label={t('pages.previousChapter')}
            onClick={onPreviousChapter}
            shortcut="Shift+ArrowRight"
            tool={ViewerTool.Chapters}
        />
    );
    const next = (
        <ControlButton
            className={
                startsWithNext ? START_WITHOUT_CHAPTERS : END_WITHOUT_CHAPTERS
            }
            disabled={disabled || page >= pageCount}
            icon={icons.next}
            label={t('pages.next')}
            onClick={onNext}
            shortcut="ArrowLeft"
        />
    );
    const previous = (
        <ControlButton
            className={
                startsWithNext ? END_WITHOUT_CHAPTERS : START_WITHOUT_CHAPTERS
            }
            disabled={disabled || page <= 1}
            icon={icons.previous}
            label={t('pages.previous')}
            onClick={onPrevious}
            shortcut="ArrowRight"
        />
    );
    return (
        <ButtonGroup aria-label={t('pages.label')}>
            {startsWithNext ? nextChapter : previousChapter}
            {startsWithNext ? next : previous}
            <PageField
                disabled={disabled}
                onGoTo={onGoTo}
                page={page}
                pageCount={pageCount}
            />
            <PageTotal disabled={disabled} pageCount={pageCount} />
            {startsWithNext ? previous : next}
            {startsWithNext ? previousChapter : nextChapter}
        </ButtonGroup>
    );
}

function keepFocus(event: Event): void {
    event.preventDefault();
}

function PageField({
    disabled,
    onGoTo,
    page,
    pageCount,
}: Pick<PageControlsProps, 'disabled' | 'onGoTo' | 'page' | 'pageCount'>) {
    const t = useTranslations('book');
    const format = useFormat();
    const noticeId = useId();
    const [draft, setDraft] = useState<null | string>(null);
    const [refusedOn, setRefusedOn] = useState<null | number>(null);
    const isRefused = refusedOn === page;

    useEffect(() => {
        if (refusedOn === null) return;
        const timer = setTimeout(() => {
            setRefusedOn(null);
        }, NOTICE_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [refusedOn]);

    const commit = () => {
        if (draft === null) return;
        setDraft(null);
        if (draft.trim() === '') return;
        const target = parsePageInput(draft, pageCount);
        if (target === null) setRefusedOn(page);
        else if (target !== page) onGoTo(target);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            setDraft(null);
            setRefusedOn(null);
        }
    };

    return (
        <Popover
            onOpenChange={() => {
                setRefusedOn(null);
            }}
            open={isRefused}
        >
            <PopoverAnchor asChild>
                <Input
                    aria-describedby={isRefused ? noticeId : undefined}
                    aria-invalid={isRefused}
                    aria-label={t('pages.number')}
                    className="h-7 w-9 px-0 text-center tabular-nums @md:w-14 @md:px-1 pointer-coarse:min-w-11"
                    disabled={disabled}
                    enterKeyHint="go"
                    inputMode="numeric"
                    onBlur={commit}
                    onChange={(event) => {
                        setDraft(event.target.value);
                        setRefusedOn(null);
                    }}
                    onFocus={(event) => {
                        event.currentTarget.select();
                    }}
                    onKeyDown={onKeyDown}
                    onMouseUp={(event) => {
                        if (draft !== null) return;
                        event.preventDefault();
                        event.currentTarget.select();
                    }}
                    value={draft ?? format.number(page)}
                />
            </PopoverAnchor>
            <PopoverContent
                className="w-max px-3 py-2"
                id={noticeId}
                onCloseAutoFocus={keepFocus}
                onFocusOutside={keepFocus}
                onOpenAutoFocus={keepFocus}
                role="status"
            >
                {t('pages.allowed', { last: format.number(pageCount) })}
            </PopoverContent>
        </Popover>
    );
}

function PageTotal({
    disabled,
    pageCount,
}: Pick<PageControlsProps, 'disabled' | 'pageCount'>) {
    const t = useTranslations('book');
    const format = useFormat();
    return (
        <ButtonGroupText
            className={cn(
                'h-7 bg-transparent px-1 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums @md:px-2.5 @md:text-[0.8rem]',
                disabled && 'opacity-50',
            )}
        >
            {pageCount > 0 ? (
                t('pages.total', { total: format.number(pageCount) })
            ) : (
                <Skeleton className="h-3 w-11" />
            )}
        </ButtonGroupText>
    );
}
