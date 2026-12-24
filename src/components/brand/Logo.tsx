import type { ComponentProps, CSSProperties } from 'react';

import { cn } from 'cn';

const SHAPE = 'M302 190 604 522H655L702 572H474L302 388ZM302 572H474L302 774Z';

const GUIDES = [
    'M302 140V836',
    'M357 140V836',
    'M371 140V836',
    'M654 140V836',
    'M713 140V836',
    'M192 190H824',
    'M176 522H840',
    'M176 572H840',
    'M192 774H824',
    'M345 190 713 636',
    'M474 572 652 774',
];

export function Logo({ className }: Readonly<{ className?: string }>) {
    return (
        <svg
            aria-hidden
            className={cn('shrink-0 fill-current', className)}
            viewBox="192 172 620 620"
        >
            <path d={SHAPE} />
        </svg>
    );
}

export function LogoDrawing({
    className,
    ...svg
}: Omit<ComponentProps<'svg'>, 'children' | 'viewBox'>) {
    return (
        <svg
            {...svg}
            aria-hidden
            className={cn('front-logo', className)}
            viewBox="143 123 730 730"
        >
            <path className="front-logo-shape" d={SHAPE} />
            {GUIDES.map((guide, order) => (
                <path
                    className="front-logo-guide"
                    d={guide}
                    key={guide}
                    pathLength={1}
                    style={guideStyle(order)}
                />
            ))}
        </svg>
    );
}

function guideStyle(order: number): CSSProperties & Record<'--order', number> {
    return { '--order': order };
}
