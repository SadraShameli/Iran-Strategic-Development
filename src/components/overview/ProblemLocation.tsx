'use client';

import { useEditing } from '~/components/editor/EditingProvider';
import { contentPathOf } from '~/lib/book/editing/contentPath';
import { editHref } from '~/lib/book/editing/editTargets';
import { Link } from '~/lib/i18n/navigation';

export interface ProblemLocationProps {
    readonly column?: number;
    readonly file: string;
    readonly line?: number;
}

export function ProblemLocation({ column, file, line }: ProblemLocationProps) {
    const { isEnabled } = useEditing();
    const text = [file, line, line === undefined ? undefined : column]
        .filter((part) => part !== undefined)
        .join(':');
    if (!isEnabled || contentPathOf(file) === null) {
        return (
            <span className="truncate font-mono text-xs" dir="ltr">
                {text}
            </span>
        );
    }
    return (
        <Link
            className="truncate font-mono text-xs underline-offset-4 hover:text-foreground hover:underline"
            dir="ltr"
            href={editHref(file, line)}
        >
            {text}
        </Link>
    );
}
