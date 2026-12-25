import { cn } from 'cn';
import { Fragment } from 'react';

import type { SnippetSegment } from '~/lib/book/search/BookSearch';

import { Persian } from '~/components/book/Persian';
import { FoundWord } from '~/components/search/FoundWord';
import { snippetDirection } from '~/components/search/snippetDirection';

export function HighlightedSnippet({
    className,
    segments,
}: Readonly<{ className?: string; segments: readonly SnippetSegment[] }>) {
    return (
        <Persian
            as="p"
            className={cn('leading-7 wrap-anywhere', className)}
            dir={snippetDirection(segments)}
        >
            {segments.map((segment, index) =>
                segment.match ? (
                    <FoundWord key={`${String(index)}-match`}>
                        {segment.text}
                    </FoundWord>
                ) : (
                    <Fragment key={`${String(index)}-text`}>
                        {segment.text}
                    </Fragment>
                ),
            )}
        </Persian>
    );
}
