'use client';

import {
    type RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import type { ResearchMatch } from '~/lib/book/research/researchMatches';

import { chunkAt } from '~/hooks/useReadHeading';
import {
    chunkOfLine,
    type ResearchLayout,
} from '~/lib/book/research/researchLayout';
import { lineAnchor } from '~/lib/book/research/researchLocation';
import { holdPlace, type PlaceHold } from '~/lib/scroll/holdPlace';
import {
    keepInView,
    onceMoved,
    toCentre,
    toEnd,
    toOffset,
    visibleTop,
} from '~/lib/scroll/keepInView';
import {
    firstInView,
    KeptPlace,
    placeIn,
    watchPlace,
} from '~/lib/scroll/keptPlace';
import { isOutOfWideBox } from '~/lib/scroll/wideBox';

export interface ReaderScroll {
    readonly goTo: (goal: Goal) => void;
    readonly lineInView: () => null | number;
    readonly materialize: (chunks: readonly number[]) => void;
    readonly materialized: ReadonlySet<number>;
}

type Goal =
    | { readonly isEnd: true }
    | {
          readonly line: number;
          readonly match?: ResearchMatch;
          readonly offset?: number;
      };

interface Reached {
    readonly onAligned: () => void;
    readonly onSettled: (target: Element) => void;
}

interface ReaderParts {
    readonly heights: readonly number[];
    readonly layout: ResearchLayout;
}

const INITIAL_CHUNKS = 2;
const ANCHOR_ID = 'id';
const ANCHORS = '[id^="line-"]';
const CURRENT_MARK = 'data-current';

export function lineOf(key: string | undefined): null | number {
    const line = Number(key?.slice(lineAnchor(0).length - 1));
    return Number.isSafeInteger(line) && line > 0 ? line : null;
}

export function useReaderScroll(
    scroller: RefObject<HTMLDivElement | null>,
    { heights, layout }: ReaderParts,
    firstLine: null | number,
    onMoved: () => void,
): ReaderScroll {
    const pending = useRef<Goal | null>(null);
    const settling = useRef<(() => void) | null>(null);
    const hold = useRef<null | PlaceHold>(null);
    const [request, setRequest] = useState(0);
    const [materialized, setMaterialized] = useState<ReadonlySet<number>>(() =>
        initialChunks(layout, firstLine),
    );

    const materialize = useCallback((chunks: readonly number[]) => {
        hold.current?.refresh();
        setMaterialized((current) => {
            const missing = chunks.filter((chunk) => !current.has(chunk));
            return missing.length === 0
                ? current
                : new Set([...current, ...missing]);
        });
    }, []);

    const goTo = useCallback(
        (goal: Goal) => {
            pending.current = goal;
            materialize(
                around(
                    layout,
                    'isEnd' in goal
                        ? layout.chunks.length - 1
                        : chunkOfLine(layout, goal.line),
                ),
            );
            setRequest((count) => count + 1);
        },
        [layout, materialize],
    );

    const lineInView = useCallback(
        () => lineOf(placeOf(scroller.current)?.key),
        [scroller],
    );

    useLayoutEffect(() => {
        if (pending.current === null) hold.current?.keep();
    }, [heights, materialized]);

    useEffect(() => {
        const goal = pending.current;
        const box = scroller.current;
        if (goal === null || !box) return;
        let forget: (() => void) | undefined;
        const stop = reach(box, goal, {
            onAligned: () => hold.current?.remember(),
            onSettled: (target) => {
                forget = onceMoved(box, target, onMoved);
            },
        });
        if (stop === null) return;
        pending.current = null;
        settling.current?.();
        settling.current = () => {
            stop();
            forget?.();
        };
    }, [materialized, onMoved, request, scroller]);

    useEffect(() => {
        const box = scroller.current;
        if (!box) return;
        const holding = holdPlace(box, [box, ...box.children], () =>
            firstInView(box, linesFrom(box)),
        );
        hold.current = holding;
        const unwatch = watchPlace(KeptPlace.Reader, box, () => placeOf(box));
        return () => {
            holding.stop();
            unwatch();
            settling.current?.();
        };
    }, [scroller]);

    useEffect(() => {
        const box = scroller.current;
        if (!box) return;
        const onKeyDown = (event: KeyboardEvent): void => {
            const isLastKey =
                event.key === 'End' ||
                (event.metaKey && event.key === 'ArrowDown');
            if (!isLastKey || event.target !== box) return;
            event.preventDefault();
            event.stopPropagation();
            goTo({ isEnd: true });
        };
        box.addEventListener('keydown', onKeyDown);
        return () => {
            box.removeEventListener('keydown', onKeyDown);
        };
    }, [goTo, scroller]);

    return { goTo, lineInView, materialize, materialized };
}

function around(layout: ResearchLayout, chunk: number): number[] {
    return [chunk - 1, chunk, chunk + 1].filter(
        (index) => index >= 0 && index < layout.chunks.length,
    );
}

function initialChunks(
    layout: ResearchLayout,
    line: null | number,
): Set<number> {
    if (typeof IntersectionObserver === 'undefined') {
        return new Set(layout.chunks.map((chunk) => chunk.index));
    }
    const first = layout.chunks
        .slice(0, INITIAL_CHUNKS)
        .map((chunk) => chunk.index);
    return new Set(
        line === null
            ? first
            : [...first, ...around(layout, chunkOfLine(layout, line))],
    );
}

function* linesFrom(box: HTMLElement): Generator<Element, void> {
    const chunk = chunkAt(box, visibleTop(box));
    for (const part of [chunk, chunk?.nextElementSibling]) {
        const lines = part?.querySelectorAll(ANCHORS) ?? [];
        for (const line of lines) {
            if (!isOutOfWideBox(line)) yield line;
        }
    }
}

function markIn(
    box: HTMLElement,
    element: Element,
    match: ResearchMatch,
): Element | undefined {
    for (const marked of box.querySelectorAll(
        `[${CSS.escape(CURRENT_MARK)}]`,
    )) {
        marked.removeAttribute(CURRENT_MARK);
    }
    const mark = element.querySelectorAll('mark')[match.order];
    mark?.setAttribute(CURRENT_MARK, '');
    return mark;
}

function placeOf(box: HTMLElement | null) {
    return box && placeIn(box, linesFrom(box), ANCHOR_ID);
}

function reach(
    box: HTMLElement,
    goal: Goal,
    { onAligned, onSettled }: Reached,
): (() => void) | null {
    const keep = (
        target: Element,
        align: (target: Element) => void,
        settle?: () => void,
    ): (() => void) =>
        keepInView(
            box,
            target,
            (element) => {
                align(element);
                onAligned();
            },
            settle,
        );
    if ('isEnd' in goal) {
        const last = [...box.querySelectorAll('[data-chunk]')].at(-1);
        return last ? keep(last, toEnd(box)) : null;
    }
    const { line, match, offset } = goal;
    const element = box.querySelector(`#${lineAnchor(line)}`);
    if (!element) return null;
    const mark = match && markIn(box, element, match);
    const target = offset === undefined ? (mark ?? element) : element;
    return keep(
        target,
        offset === undefined ? toCentre : toOffset(box, offset),
        () => {
            onSettled(target);
        },
    );
}
