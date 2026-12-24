'use client';

import { useTranslations } from 'next-intl';
import {
    memo,
    type RefObject,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { ResearchDocument } from '~/lib/book/research/researchDocument';

import { Persian } from '~/components/book/Persian';
import { CopyCitationButton } from '~/components/research/CopyCitationButton';
import { keepInView } from '~/components/research/keepInView';
import {
    lineAnchor,
    ResearchGroups,
} from '~/components/research/ResearchMarkdown';
import { ResearchToc } from '~/components/research/ResearchToc';
import { Badge } from '~/components/ui/badge';
import {
    anchorLine,
    chunkOfLine,
    headingNamed,
    layoutResearchDocument,
    type ResearchChunk,
    type ResearchHeading,
    type ResearchLayout,
    sectionAt,
} from '~/lib/book/research/researchLayout';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ReaderTarget {
    readonly heading: null | string;
    readonly line: null | number;
}

export interface ResearchDocumentViewProps {
    readonly document: ResearchDocument;
    readonly highlight: null | RegExp;
    readonly kindLabel: null | string;
    readonly onNavigate: (line: number) => void;
    readonly target: ReaderTarget;
    readonly words: null | number;
}

export const FIRST_RENDER_MEASURE = 'research:first-render';

const CHUNK_MARGIN = '1500px 0px';
const SPY_OFFSET = 96;
const PX_PER_CHARACTER = 0.42;
const PX_PER_GROUP = 18;
const MIN_ESTIMATE = 160;
const INITIAL_CHUNKS = 2;

export function ResearchDocumentView({
    document: research,
    highlight,
    kindLabel,
    onNavigate,
    target,
    words,
}: ResearchDocumentViewProps) {
    const t = useTranslations('research.reader');
    const format = useFormat();
    const prepared = useMemo(() => {
        const startedAt = performance.now();
        return {
            layout: layoutResearchDocument(
                research.body,
                research.bodyStartLine,
            ),
            startedAt,
        };
    }, [research]);
    const { layout } = prepared;
    const anchor = useMemo(() => targetLine(layout, target), [layout, target]);
    const scroller = useRef<HTMLDivElement>(null);
    const headingElements = useRef(new Map<number, HTMLElement>());
    const pendingScroll = useRef<null | number>(anchor);
    const settling = useRef<(() => void) | null>(null);
    const [scrollRequest, setScrollRequest] = useState(0);
    const [activeHeading, setActiveHeading] = useState<null | number>(null);
    const [materialized, setMaterialized] = useState<ReadonlySet<number>>(() =>
        initialChunks(layout, anchor),
    );

    const materialize = useCallback((chunks: readonly number[]) => {
        setMaterialized((current) => {
            const missing = chunks.filter((chunk) => !current.has(chunk));
            return missing.length === 0
                ? current
                : new Set([...current, ...missing]);
        });
    }, []);

    const goTo = useCallback(
        (line: number) => {
            pendingScroll.current = line;
            materialize(around(layout, chunkOfLine(layout, line)));
            setScrollRequest((count) => count + 1);
        },
        [layout, materialize],
    );

    const onHeading = useCallback(
        (heading: number, element: HTMLElement | null) => {
            if (element) {
                headingElements.current.set(heading, element);
            } else {
                headingElements.current.delete(heading);
            }
        },
        [],
    );

    const observe = useChunkObserver(scroller, materialize);
    useScrollSpy(scroller, headingElements, setActiveHeading);

    useEffect(() => {
        performance.measure(FIRST_RENDER_MEASURE, {
            detail: { id: research.id },
            end: performance.now(),
            start: prepared.startedAt,
        });
    }, [prepared, research.id]);

    useEffect(() => {
        if (anchor !== null) goTo(anchor);
    }, [anchor, goTo]);

    useEffect(() => {
        const line = pendingScroll.current;
        const container = scroller.current;
        if (line === null || !container) return;
        const element = container.querySelector(`#${lineAnchor(line)}`);
        if (!element) return;
        pendingScroll.current = null;
        settling.current?.();
        settling.current = keepInView(container, element);
    }, [materialized, scrollRequest]);

    useEffect(
        () => () => {
            settling.current?.();
        },
        [],
    );

    const active =
        activeHeading === null
            ? null
            : (layout.headings[activeHeading] ?? null);
    const section =
        active ?? (anchor === null ? null : sectionAt(layout, anchor));
    const anchorChunk = anchor === null ? null : chunkOfLine(layout, anchor);

    return (
        <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex min-h-12 flex-wrap items-center gap-2 border-b px-4 py-2">
                    <Persian
                        as="h2"
                        className="min-w-40 flex-1 truncate text-base font-semibold"
                    >
                        {research.title}
                    </Persian>
                    <div className="flex items-center gap-2 whitespace-nowrap">
                        {kindLabel ? (
                            <Badge variant="secondary">{kindLabel}</Badge>
                        ) : null}
                        {words === null ? null : (
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {t('words', {
                                    count: words,
                                    words: format.count(words),
                                })}
                            </span>
                        )}
                        <CopyCitationButton
                            id={research.id}
                            line={section?.line ?? anchor}
                            section={section?.text ?? null}
                        />
                    </div>
                </div>
                <div
                    className="min-h-0 flex-1 overflow-y-auto"
                    data-slot="research-scroll"
                    ref={scroller}
                >
                    <Persian
                        as="div"
                        className="mx-auto max-w-3xl p-6 text-[1.0625rem]"
                    >
                        {layout.chunks.length === 0 ? (
                            <p className="text-muted-foreground">…</p>
                        ) : null}
                        {layout.chunks.map((chunk) => (
                            <ChunkSection
                                chunk={chunk}
                                highlight={highlight}
                                isMaterialized={materialized.has(chunk.index)}
                                key={chunk.index}
                                observe={observe}
                                onHeading={onHeading}
                                target={
                                    chunk.index === anchorChunk ? anchor : null
                                }
                            />
                        ))}
                    </Persian>
                </div>
            </div>
            {layout.headings.length > 0 ? (
                <aside className="hidden w-72 shrink-0 border-s lg:flex lg:flex-col">
                    <ResearchToc
                        activeIndex={activeHeading}
                        headings={layout.headings}
                        onSelect={(heading: ResearchHeading) => {
                            goTo(heading.line);
                            onNavigate(heading.line);
                        }}
                    />
                </aside>
            ) : null}
        </div>
    );
}

const ChunkSection = memo(function ChunkSection({
    chunk,
    highlight,
    isMaterialized,
    observe,
    onHeading,
    target,
}: Readonly<{
    chunk: ResearchChunk;
    highlight: null | RegExp;
    isMaterialized: boolean;
    observe: (element: HTMLElement | null) => (() => void) | undefined;
    onHeading: (heading: number, element: HTMLElement | null) => void;
    target: null | number;
}>) {
    const estimate = Math.max(
        MIN_ESTIMATE,
        Math.round(
            chunk.size * PX_PER_CHARACTER + chunk.groups.length * PX_PER_GROUP,
        ),
    );
    return isMaterialized ? (
        <section
            data-chunk={chunk.index}
            style={{
                containIntrinsicSize: `auto ${String(estimate)}px`,
                contentVisibility: 'auto',
            }}
        >
            <ResearchGroups
                groups={chunk.groups}
                highlight={highlight}
                onHeading={onHeading}
                target={target}
            />
        </section>
    ) : (
        <section
            aria-busy="true"
            data-chunk={chunk.index}
            ref={observe}
            style={{ height: `${String(estimate)}px` }}
        />
    );
});

function around(layout: ResearchLayout, chunk: number): number[] {
    return [chunk - 1, chunk, chunk + 1].filter(
        (index) => index >= 0 && index < layout.chunks.length,
    );
}

function initialChunks(
    layout: ResearchLayout,
    anchor: null | number,
): Set<number> {
    if (typeof IntersectionObserver === 'undefined') {
        return new Set(layout.chunks.map((chunk) => chunk.index));
    }
    const chunks = new Set(
        Array.from(
            { length: Math.min(INITIAL_CHUNKS, layout.chunks.length) },
            (_, index) => index,
        ),
    );
    if (anchor !== null) {
        const neighbours = around(layout, chunkOfLine(layout, anchor));
        for (const chunk of neighbours) chunks.add(chunk);
    }
    return chunks;
}

function targetLine(
    layout: ResearchLayout,
    target: ReaderTarget,
): null | number {
    if (target.line !== null) return anchorLine(layout, target.line);
    return target.heading === null
        ? null
        : (headingNamed(layout, target.heading)?.line ?? null);
}

function useChunkObserver(
    scroller: RefObject<HTMLDivElement | null>,
    onVisible: (chunks: readonly number[]) => void,
): (element: HTMLElement | null) => (() => void) | undefined {
    const observer = useRef<IntersectionObserver | null>(null);
    const waiting = useRef(new Set<HTMLElement>());

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return;
        const instance = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .map((entry) =>
                        entry.target instanceof HTMLElement
                            ? Number(entry.target.dataset.chunk)
                            : NaN,
                    )
                    .filter((chunk) => Number.isSafeInteger(chunk));
                if (visible.length > 0) onVisible(visible);
            },
            { root: scroller.current, rootMargin: CHUNK_MARGIN },
        );
        observer.current = instance;
        for (const element of waiting.current) instance.observe(element);
        return () => {
            instance.disconnect();
            observer.current = null;
        };
    }, [onVisible, scroller]);

    return useCallback((element: HTMLElement | null) => {
        if (!element) return;
        waiting.current.add(element);
        observer.current?.observe(element);
        return () => {
            waiting.current.delete(element);
            observer.current?.unobserve(element);
        };
    }, []);
}

function useScrollSpy(
    scroller: RefObject<HTMLDivElement | null>,
    headings: RefObject<Map<number, HTMLElement>>,
    onActive: (heading: null | number) => void,
): void {
    useEffect(() => {
        const element = scroller.current;
        if (!element) return;
        let frame = 0;
        const update = (): void => {
            frame = 0;
            const line = element.getBoundingClientRect().top + SPY_OFFSET;
            const indexes = [...headings.current.keys()].toSorted(
                (a, b) => a - b,
            );
            let low = 0;
            let high = indexes.length - 1;
            let found: null | number = null;
            while (low <= high) {
                const middle = Math.floor((low + high) / 2);
                const index = indexes[middle] ?? 0;
                const top =
                    headings.current.get(index)?.getBoundingClientRect().top ??
                    0;
                if (top <= line) {
                    found = index;
                    low = middle + 1;
                } else {
                    high = middle - 1;
                }
            }
            onActive(found);
        };
        const onScroll = (): void => {
            if (frame === 0) frame = requestAnimationFrame(update);
        };
        element.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            element.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(frame);
        };
    }, [headings, onActive, scroller]);
}
