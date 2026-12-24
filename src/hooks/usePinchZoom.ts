'use client';

import { type RefCallback, useCallback } from 'react';

import type { ClientPoint } from '~/components/book/viewer/types';

import {
    animationFrames,
    PinchBatcher,
} from '~/components/book/viewer/PinchBatcher';
import { pinchFactor, wheelUnitOf } from '~/components/book/viewer/zoom';

export interface PinchTarget {
    pinch(factor: number, origin: ClientPoint): void;
}

interface GestureLike {
    readonly clientX: number;
    readonly clientY: number;
    readonly scale: number;
}

export function usePinchZoom(
    target: null | PinchTarget,
): RefCallback<HTMLElement> {
    return useCallback<RefCallback<HTMLElement>>(
        (element) => {
            if (!element || !target) return;
            const batcher = new PinchBatcher((factor, origin) => {
                target.pinch(factor, origin);
            }, animationFrames);
            const abort = new AbortController();
            const options = { passive: false, signal: abort.signal };
            const gesture = { isActive: false, scale: 1 };
            element.addEventListener(
                'wheel',
                (event) => {
                    if (!event.ctrlKey || gesture.isActive) return;
                    event.preventDefault();
                    batcher.add(
                        pinchFactor(event.deltaY, wheelUnitOf(event.deltaMode)),
                        { x: event.clientX, y: event.clientY },
                    );
                },
                options,
            );
            element.addEventListener(
                'gesturestart',
                (event) => {
                    event.preventDefault();
                    gesture.isActive = true;
                    gesture.scale = 1;
                },
                options,
            );
            element.addEventListener(
                'gesturechange',
                (event) => {
                    event.preventDefault();
                    if (!isGesture(event) || event.scale <= 0) return;
                    batcher.add(event.scale / gesture.scale, {
                        x: event.clientX,
                        y: event.clientY,
                    });
                    gesture.scale = event.scale;
                },
                options,
            );
            element.addEventListener(
                'gestureend',
                () => {
                    gesture.isActive = false;
                },
                options,
            );
            return () => {
                abort.abort();
                batcher.dispose();
            };
        },
        [target],
    );
}

function isGesture(event: Event): event is Event & GestureLike {
    return (
        'scale' in event &&
        typeof event.scale === 'number' &&
        'clientX' in event &&
        typeof event.clientX === 'number' &&
        'clientY' in event &&
        typeof event.clientY === 'number'
    );
}
