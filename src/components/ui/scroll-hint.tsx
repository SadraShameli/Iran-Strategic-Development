'use client';

import * as React from 'react';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';

type Overflow = { above: boolean; below: boolean };

const NO_OVERFLOW: Overflow = { above: false, below: false };

function overflowOf(element: HTMLElement): Overflow {
    const { clientHeight, scrollHeight, scrollTop } = element;
    return {
        above: scrollTop > 1,
        below: scrollTop + clientHeight < scrollHeight - 1,
    };
}

function ScrollHint({ children }: React.PropsWithChildren) {
    const start = React.useRef<HTMLDivElement>(null);
    const [overflow, setOverflow] = React.useState(NO_OVERFLOW);

    React.useEffect(() => {
        const scroller = start.current?.parentElement;
        if (!scroller) return;
        const update = () => {
            const next = overflowOf(scroller);
            setOverflow((current) =>
                current.above === next.above && current.below === next.below
                    ? current
                    : next,
            );
        };
        const sizes = new ResizeObserver(update);
        const rows = new MutationObserver(update);
        sizes.observe(scroller);
        rows.observe(scroller, { childList: true, subtree: true });
        scroller.addEventListener('scroll', update, { passive: true });
        update();
        return () => {
            sizes.disconnect();
            rows.disconnect();
            scroller.removeEventListener('scroll', update);
        };
    }, []);

    return (
        <>
            <div
                ref={start}
                aria-hidden
                data-slot="scroll-hint-above"
                data-shown={overflow.above}
                className="pointer-events-none sticky top-0 z-10 h-0 opacity-0 transition-opacity data-[shown=true]:opacity-100"
            >
                <div className="absolute -inset-x-1 top-0 flex h-7 items-start justify-center bg-linear-to-b from-popover from-55% to-transparent pt-0.5">
                    <ChevronUpIcon className="size-4 text-foreground" />
                </div>
            </div>
            {children}
            <div
                aria-hidden
                data-slot="scroll-hint-below"
                data-shown={overflow.below}
                className="pointer-events-none sticky bottom-0 z-10 h-0 opacity-0 transition-opacity data-[shown=true]:opacity-100"
            >
                <div className="absolute -inset-x-1 bottom-0 flex h-7 items-end justify-center bg-linear-to-t from-popover from-55% to-transparent pb-0.5">
                    <ChevronDownIcon className="size-4 text-foreground" />
                </div>
            </div>
        </>
    );
}

export { ScrollHint };
