'use client';

import { MarkedText } from '~/components/book/MarkedText';
import { usePlaceLanguage } from '~/hooks/usePlaceLanguage';
import { contentPathOf } from '~/lib/book/editing/contentPath';
import { editHref } from '~/lib/book/editing/editTargets';
import { Link } from '~/lib/i18n/navigation';
import {
    type PlacedBook,
    type PlaceInBook,
    placeText,
} from '~/lib/i18n/placeText';

export interface ProblemLocationProps {
    readonly book: PlacedBook;
    readonly place: PlaceInBook;
}

export function ProblemLocation({ book, place }: ProblemLocationProps) {
    const text = placeText(place, book, usePlaceLanguage());
    if (contentPathOf(place.file) === null) {
        return (
            <span className="wrap-anywhere">
                <MarkedText text={text} />
            </span>
        );
    }
    return (
        <Link
            className="flex w-fit wrap-anywhere underline decoration-input underline-offset-4 hover:text-foreground hover:decoration-current pointer-coarse:min-h-11 pointer-coarse:items-center"
            href={editHref(place.file, place.line)}
        >
            <MarkedText text={text} />
        </Link>
    );
}
