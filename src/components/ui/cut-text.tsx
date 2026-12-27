'use client';

import { cn } from 'cn';
import * as React from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import { IconTooltip } from '~/components/ui/tooltip';
import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';
import { textParts } from '~/lib/i18n/textParts';

const TOOLTIP_DELAY_MS = 500;
const HIDDEN_LINE_PX = 8;

function CutText({
    children,
    className,
    text,
    ...props
}: Omit<React.ComponentProps<'span'>, 'dir' | 'lang'> & { text: string }) {
    const isMixed = textParts(text).length > 1;
    const direction = isMixed ? undefined : (textDirection(text) ?? undefined);
    const isPersian = direction === TextDirection.RightToLeft;
    return (
        <span
            data-slot="cut-text"
            className={cn(
                'block max-w-full min-w-0 truncate',
                isPersian && 'font-persian ltr:text-end',
                className,
            )}
            dir={direction}
            lang={isPersian ? 'fa' : undefined}
            {...props}
        >
            {children ?? (isMixed ? <MarkedText text={text} /> : text)}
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
            label={text}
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
