'use client';

import { type RefObject, useEffect, useRef } from 'react';

import type { Place } from '~/lib/history/historyEntry';

import { holdPlace } from '~/lib/scroll/holdPlace';
import { keepInView, toOffset } from '~/lib/scroll/keepInView';
import {
    firstInView,
    type KeptPlace,
    keptPlace,
    placeIn,
    watchPlace,
} from '~/lib/scroll/keptPlace';

interface KeptPlaceOptions {
    readonly attribute: `data-${string}`;
    readonly content: null | string;
    readonly name: KeptPlace;
    readonly scroller: null | RefObject<HTMLElement | null>;
}

interface Remembered {
    readonly content: string;
    readonly place: Place;
}

export function useKeptPlace({
    attribute,
    content,
    name,
    scroller,
}: KeptPlaceOptions): void {
    const last = useRef<null | Remembered>(null);
    useEffect(() => {
        const box = scroller ? scroller.current : document.documentElement;
        if (box === null || content === null) return;
        const items = () => box.querySelectorAll(`[${CSS.escape(attribute)}]`);
        const place =
            keptPlace(name) ??
            (last.current?.content === content ? last.current.place : null);
        const target = [...items()].find(
            (item) => item.getAttribute(attribute) === place?.key,
        );
        const settle =
            place && target
                ? keepInView(box, target, toOffset(box, place.offset))
                : null;
        const hold = holdPlace(box, [box], () => firstInView(box, items()));
        const unwatch = watchPlace(
            name,
            box,
            () => placeIn(box, items(), attribute),
            (saved) => {
                last.current = { content, place: saved };
            },
        );
        return () => {
            settle?.();
            hold.stop();
            unwatch();
        };
    }, [attribute, content, name, scroller]);
}
