import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { Children, Fragment } from 'react';

const WORDS = /(\s+)/u;

export function Claim() {
    const t = useTranslations('front');
    const claim = t.rich('claim', { no: struck, yes: stressed });
    return (
        <div className="h-[270vh]" data-story="claim">
            <div className="front-gutter sticky top-0 grid h-svh place-content-center pt-16">
                <p className="max-w-[21em] text-center text-[clamp(1.5rem,min(3.4vw,6svh),3.25rem)] leading-[1.75] font-medium text-balance short:max-w-[30em] short:text-[clamp(1.25rem,min(3.4vw,7svh),3.25rem)] short:leading-normal">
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

function struck(chunks: ReactNode) {
    return (
        <span className="front-word" data-story="word">
            <span className="front-struck" data-story="struck">
                {chunks}
            </span>
        </span>
    );
}

function wordByWord(text: string): ReactNode {
    return text.split(WORDS).map((word, index) => (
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
