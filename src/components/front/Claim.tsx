import type { CSSProperties, ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { Children, Fragment } from 'react';

import { tieLastWords } from '~/lib/front/tieLastWords';

const WORDS = /(\s+)/u;
const WORD_STARTS = /(?<=\s)(?=\S)/u;

export function Claim() {
    const t = useTranslations('front');
    const claim = t.rich('claim', { no: struck, yes: stressed });
    return (
        <div className="h-[270vh]" data-story="claim">
            <div className="front-gutter sticky top-0 grid h-svh place-content-center pt-16">
                <p
                    className="max-w-[21em] text-center text-[clamp(1.5rem,min(3.4vw,6svh),3.25rem)] leading-[1.75] font-medium text-pretty short:max-w-[30em] short:text-[clamp(1.25rem,min(3.4vw,7svh),3.25rem)] short:leading-normal"
                    data-story="calm"
                >
                    {Children.map(claim, (part) =>
                        typeof part === 'string' ? wordByWord(part) : part,
                    )}
                </p>
            </div>
        </div>
    );
}

function stressed(chunks: ReactNode) {
    return (
        <span className="front-word front-stressed" data-story="word">
            {chunks}
        </span>
    );
}

function strokePlace(
    index: number,
    count: number,
): CSSProperties & Record<`--${string}`, number> {
    return { '--stroke': index, '--strokes': count };
}

function strokes(phrase: string): ReactNode {
    const words = phrase.split(WORD_STARTS);
    return words.map((word, index) => (
        <Fragment key={`${String(index)}-${word}`}>
            {index === 0 ? null : <wbr />}
            <span
                className="front-stroke"
                style={strokePlace(index, words.length)}
            >
                {word}
            </span>
        </Fragment>
    ));
}

function struck(chunks: ReactNode) {
    return (
        <span className="front-word" data-story="word">
            <span className="front-struck" data-story="struck">
                {Children.map(chunks, (part) =>
                    typeof part === 'string' ? strokes(part) : part,
                )}
            </span>
        </span>
    );
}

function wordByWord(text: string): ReactNode {
    return tieLastWords(text)
        .split(WORDS)
        .map((word, index) => (
            <Fragment key={`${String(index)}-${word}`}>
                {word.trim() === '' ? (
                    word
                ) : (
                    <span className="front-word" data-story="word">
                        {word}
                    </span>
                )}
            </Fragment>
        ));
}
