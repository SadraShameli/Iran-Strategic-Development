import { cn } from 'cn';
import { Fragment } from 'react';

import type { SnippetSegment } from '~/lib/book/search/BookSearch';

import { Persian } from '~/components/book/Persian';

export function HighlightedSnippet({
    className,
    segments,
}: Readonly<{ className?: string; segments: readonly SnippetSegment[] }>) {
    return (
        <Persian as="p" className={cn('leading-7', className)}>
            {segments.map((segment, index) =>
                segment.match ? (
                    <mark
                        className="rounded-[3px] bg-highlight box-decoration-clone text-highlight-foreground"
                        key={`${String(index)}-match`}
                    >
                        {segment.text}
                    </mark>
                ) : (
                    <Fragment key={`${String(index)}-text`}>
                        {segment.text}
                    </Fragment>
                ),
            )}
        </Persian>
    );
}
