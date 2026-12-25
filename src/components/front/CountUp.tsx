'use client';

import { useEffect, useRef, useState } from 'react';

import { useFormat } from '~/lib/i18n/useFormat';

const DURATION_MS = 1300;
const VISIBLE_SHARE = 0.6;

export function CountUp({ value }: Readonly<{ value: number }>) {
    const format = useFormat();
    const text = useRef<HTMLParagraphElement>(null);
    const [shown, setShown] = useState(value);

    useEffect(() => {
        const element = text.current;
        if (
            !element ||
            matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            return;
        }
        let animation = 0;
        let isWaiting = false;
        const observer = new IntersectionObserver(
            (entries) => {
                const isSeen = entries.some((entry) => entry.isIntersecting);
                if (!isSeen) {
                    isWaiting = true;
                    setShown(0);
                    return;
                }
                observer.disconnect();
                if (!isWaiting) return;
                const start = performance.now();
                const count = (now: number) => {
                    const passed = Math.min(1, (now - start) / DURATION_MS);
                    setShown(Math.round(value * (1 - (1 - passed) ** 4)));
                    if (passed < 1) animation = requestAnimationFrame(count);
                };
                animation = requestAnimationFrame(count);
            },
            { threshold: VISIBLE_SHARE },
        );
        observer.observe(element);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(animation);
        };
    }, [value]);

    return (
        <p
            className="text-4xl/tight font-semibold text-foreground tabular-nums"
            ref={text}
        >
            <span className="sr-only">{format.number(value)}</span>
            <span aria-hidden>{format.number(shown)}</span>
        </p>
    );
}
