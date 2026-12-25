'use client';

import * as React from 'react';
import { cn } from 'cn';

import { IconTooltip } from '~/components/ui/tooltip';
import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';

const TOOLTIP_DELAY_MS = 500;
const HIDDEN_LINE_PX = 8;

function CutText({
    children,
    className,
    text,
    ...props
}: Omit<React.ComponentProps<'span'>, 'dir' | 'lang'> & { text: string }) {
    const direction = textDirection(text) ?? undefined;
    return (
        <span
            data-slot="cut-text"
            className={cn('block max-w-full min-w-0 truncate', className)}
            dir={direction}
            lang={direction === TextDirection.RightToLeft ? 'fa' : undefined}
            {...props}
        >
            {children ?? text}
        </span>
    );
}

function CutTextTooltip({
    text,
    ...props
}: Omit<
    React.ComponentProps<typeof IconTooltip>,
    'canOpen' | 'delayDuration' | 'label'
> & { text: string }) {
    return (
        <IconTooltip
            canOpen={hasCutText}
            delayDuration={TOOLTIP_DELAY_MS}
            label={<span dir={textDirection(text) ?? undefined}>{text}</span>}
            {...props}
        />
    );
}

function hasCutText(trigger: HTMLElement): boolean {
    return [
        trigger,
        ...trigger.querySelectorAll<HTMLElement>('[data-slot="cut-text"]'),
    ].some(
        (element) =>
            element.dataset.slot === 'cut-text' &&
            (element.scrollWidth > element.clientWidth ||
                element.scrollHeight >= element.clientHeight + HIDDEN_LINE_PX),
    );
}

export { CutText, CutTextTooltip };
