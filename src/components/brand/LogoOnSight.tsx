'use client';

import { useEffect, useRef } from 'react';

import { LogoDrawing } from '~/components/brand/Logo';

const MOSTLY_VISIBLE = 0.6;

export function LogoOnSight({ className }: Readonly<{ className?: string }>) {
    const drawing = useRef<SVGSVGElement>(null);
    useEffect(() => {
        const element = drawing.current;
        if (element === null) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.every((entry) => !entry.isIntersecting)) return;
                element.dataset.seen = '';
                observer.disconnect();
            },
            { threshold: MOSTLY_VISIBLE },
        );
        observer.observe(element);
        return () => {
            observer.disconnect();
        };
    }, []);
    return <LogoDrawing className={className} data-waits="" ref={drawing} />;
}
