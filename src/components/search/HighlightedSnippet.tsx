import { cn } from 'cn';
import { Fragment } from 'react';

import { Persian } from '~/components/book/Persian';
import { FoundWord } from '~/components/search/FoundWord';
import { snippetDirection } from '~/components/search/snippetDirection';
import type { SnippetSegment } from '~/lib/book/search/BookSearch';
import { TextDirection } from '~/lib/i18n/Locale';

export function HighlightedSnippet({
    className,
    segments,
}: Readonly<{ className?: string; segments: readonly SnippetSegment[] }>) {
    const look = cn('leading-7 wrap-anywhere', className);
    const words = segments.map((segment, index) =>
        segment.match ? (
            <FoundWord key={`${String(index)}-match`}>{segment.text}</FoundWord>
        ) : (
            <Fragment key={`${String(index)}-text`}>{segment.text}</Fragment>
        ),
    );
    return snippetDirection(segments) === TextDirection.RightToLeft ? (
        <Persian as="p" className={look}>
            {words}
        </Persian>
    ) : (
        <p className={look} dir={TextDirection.LeftToRight}>
            {words}
        </p>
    );
}
