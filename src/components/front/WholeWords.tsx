import { Fragment } from 'react';

const GAPS = /(\s+)/u;
const LONG_WORD = 12;

export function WholeWords({ children }: Readonly<{ children: string }>) {
    return children
        .split(GAPS)
        .map((word, index) => (
            <Fragment key={`${String(index)}-${word}`}>
                {word.length < LONG_WORD ? (
                    word
                ) : (
                    <span className="inline-block max-w-full align-top wrap-break-word hyphens-auto">
                        {word}
                    </span>
                )}
            </Fragment>
        ));
}
