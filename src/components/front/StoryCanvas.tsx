'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef } from 'react';

import { COUNTRY_PLACES } from '~/components/front/countries';
import { ONE_COLUMN, StoryLoop } from '~/components/front/StoryLoop';
import { useStory } from '~/components/front/StoryProvider';
import { firstYearIn } from '~/components/front/years';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function StoryCanvas({
    isLoginOnly = false,
    layers,
}: Readonly<{ isLoginOnly?: boolean; layers?: Promise<number | undefined> }>) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const story = useStory();
    const direction = useDirection();
    const locale = useLocale();

    useEffect(() => {
        const element = canvas.current;
        const root = element?.parentElement;
        if (!element || !root) return;
        const isReduced = matchMedia(REDUCED_MOTION).matches;
        if (isReduced) story.update({ isHeld: true });
        const running = new StoryLoop(root, story, {
            firstYear: firstYearIn(locale),
            isLoginOnly,
            isReduced,
            isRightToLeft: direction === TextDirection.RightToLeft,
        });
        running.start();
        const abort = new AbortController();
        const { signal } = abort;
        const draw = async () => {
            try {
                const [{ PointField }, count] = await Promise.all([
                    import('~/components/front/scene/PointField'),
                    layers,
                ]);
                if (signal.aborted) return;
                const field = new PointField(element, COUNTRY_PLACES, count);
                const isPrepared = await field.prepare(signal);
                if (!isPrepared) {
                    field.dispose();
                    return;
                }
                running.use(field);
                element.dataset.ready = '';
            } catch {
                element.hidden = true;
            }
        };
        const oneColumn = matchMedia(ONE_COLUMN);
        if (isLoginOnly && oneColumn.matches) {
            oneColumn.addEventListener(
                'change',
                () => {
                    void draw();
                },
                { once: true, signal },
            );
        } else {
            void draw();
        }
        return () => {
            abort.abort();
            delete element.dataset.ready;
            running.stop();
        };
    }, [direction, isLoginOnly, layers, locale, story]);

    return <canvas aria-hidden className="front-canvas" ref={canvas} />;
}
