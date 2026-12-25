'use client';

import { useTranslations } from 'next-intl';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
} from 'react';

import type { Neighbours } from '~/lib/book/research/researchBrowse';
import type { ResearchDocument } from '~/lib/book/research/researchDocument';

import { HighlightBar } from '~/components/book/HighlightBar';
import { Persian } from '~/components/book/Persian';
import { ViewerStrip } from '~/components/book/ViewerStrip';
import { ChunkSection } from '~/components/research/ChunkSection';
import { ContentsSheet } from '~/components/research/ContentsSheet';
import {
    type CitedPlace,
    CopyCitationButton,
} from '~/components/research/CopyCitationButton';
import { DocumentHead } from '~/components/research/DocumentHead';
import { DocumentNeighbours } from '~/components/research/DocumentNeighbours';
import { type BackLink, ReaderBar } from '~/components/research/ReaderBar';
import { ResearchToc } from '~/components/research/ResearchToc';
import { scrollRegion } from '~/components/research/scrollRegion';
import { useChunkObserver } from '~/hooks/useChunkObserver';
import { useElementWidth } from '~/hooks/useElementWidth';
import { HighlightStatus } from '~/hooks/useHighlight';
import { lineOf, useReaderScroll } from '~/hooks/useReaderScroll';
import { useReadHeading } from '~/hooks/useReadHeading';
import { chunkHeight, TEXT_COLUMN_PX } from '~/lib/book/research/chunkHeight';
import {
    anchorLine,
    chunkOfLine,
    headingNamed,
    layoutResearchDocument,
    type ResearchHeading,
    type ResearchLayout,
    sectionAt,
} from '~/lib/book/research/researchLayout';
import { lineAnchor } from '~/lib/book/research/researchLocation';
import {
    matchesIn,
    type ResearchMatch,
} from '~/lib/book/research/researchMatches';
import { useFormat } from '~/lib/i18n/useFormat';
import { MOVES_BY_HAND } from '~/lib/scroll/keepInView';
import { KeptPlace, keptPlace } from '~/lib/scroll/keptPlace';

export interface ReaderTarget {
    readonly heading: null | string;
    readonly line: null | number;
}

export interface ResearchDocumentViewProps {
    readonly back: BackLink;
    readonly document: ResearchDocument;
    readonly isTocBeside: boolean;
    readonly kindLabel: null | string;
    readonly neighbours: Neighbours | null;
    readonly onNavigate: (line: number) => void;
    readonly search: null | ReaderSearch;
    readonly target: ReaderTarget;
    readonly words: null | number;
}

interface ReaderSearch {
    readonly expression: RegExp;
    readonly onClear: () => void;
    readonly query: string;
}

export const FIRST_RENDER_MEASURE = 'research:first-render';

const HEADING_OFFSET = 24;
const NARROWEST_PX = 240;
const SIDE_PX = 48;
const USUAL_WIDTH = TEXT_COLUMN_PX + SIDE_PX;

export function ResearchDocumentView({
    back,
    document: research,
    isTocBeside,
    kindLabel,
    neighbours,
    onNavigate,
    search,
    target,
    words,
}: ResearchDocumentViewProps) {
    const tToc = useTranslations('research.toc');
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
    const expression = search?.expression ?? null;
    const matches = useMemo(
        () => (expression === null ? [] : matchesIn(layout, expression)),
        [expression, layout],
    );
    const scroller = useRef<HTMLDivElement>(null);
    const headingElements = useRef(new Map<number, HTMLElement>());
    const navigatedTo = useRef<null | number>(null);
    const [chosen, setChosen] = useState<null | number>(null);
    const [current, setCurrent] = useState({ expression, index: -1 });
    const [measure, width] = useElementWidth();
    const column = Math.min(
        TEXT_COLUMN_PX,
        Math.max(NARROWEST_PX, (width ?? USUAL_WIDTH) - SIDE_PX),
    );
    const heights = useMemo(
        () => layout.chunks.map((chunk) => chunkHeight(chunk, column)),
        [column, layout],
    );
    const release = useCallback(() => {
        setChosen(null);
    }, []);
    const { goTo, lineInView, materialize, materialized } = useReaderScroll(
        scroller,
        { heights, layout },
        anchor,
        release,
    );
    const observe = useChunkObserver(scroller, materialize);
    const read = useReadHeading(
        scroller,
        headingElements,
        layout,
        materialized,
    );
    const matchIndex =
        current.expression === expression && current.index >= 0
            ? current.index
            : null;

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
    const goToLine = (line: number, match?: ResearchMatch): void => {
        const section = sectionAt(layout, line);
        setChosen(section && layout.headings.indexOf(section));
        goTo({
            line,
            ...(match && { match }),
            ...(section?.line === line && { offset: HEADING_OFFSET }),
        });
    };
    const goToMatch = (index: number): void => {
        const match = matches[index];
        if (!match) return;
        setChosen(null);
        setCurrent({ expression, index });
        goTo({ line: match.anchor, match });
    };
    const matchFrom = (line: number): number =>
        matches.findIndex((match) => match.anchor >= line);
    const stepMatch = (step: -1 | 1): void => {
        const count = matches.length;
        if (matchIndex !== null) {
            goToMatch((matchIndex + step + count) % count);
            return;
        }
        const next = matchFrom(lineInView() ?? 0);
        const from = next === -1 ? count : next;
        goToMatch((step === 1 ? from : from - 1 + count) % count);
    };

    const open = useEffectEvent(() => {
        const isOwnStep = anchor !== null && navigatedTo.current === anchor;
        navigatedTo.current = null;
        if (isOwnStep) return;
        const place = keptPlace(KeptPlace.Reader);
        const line = lineOf(place?.key);
        if (place && line !== null) {
            setChosen(null);
            goTo({ line, offset: place.offset });
        } else if (anchor === null) {
            goToMatch(0);
        } else {
            const index = matchAt(matches, anchor, target.line ?? anchor);
            goToLine(anchor, matches[index]);
            if (index !== -1) setCurrent({ expression, index });
        }
    });
    useEffect(() => {
        open();
    }, [anchor, target.line]);

    useEffect(() => {
        performance.measure(FIRST_RENDER_MEASURE, {
            detail: { id: research.id },
            end: performance.now(),
            start: prepared.startedAt,
        });
    }, [prepared, research.id]);

    useEffect(() => {
        const box = scroller.current;
        if (!box) return;
        for (const type of MOVES_BY_HAND) {
            box.addEventListener(type, release, { passive: true });
        }
        return () => {
            for (const type of MOVES_BY_HAND)
                box.removeEventListener(type, release);
        };
    }, [release]);

    const onSelect = (heading: ResearchHeading): void => {
        const isInAddress =
            heading.line === anchor && heading.line === target.line;
        navigatedTo.current = isInAddress ? null : heading.line;
        goToLine(heading.line);
        onNavigate(heading.line);
    };
    const citedPlace = (): CitedPlace => {
        const box = scroller.current;
        const opened =
            anchor === null
                ? null
                : box?.querySelector(`#${lineAnchor(anchor)}`);
        const isOpenedInView = box && opened && isInside(box, opened);
        const heading = isOpenedInView
            ? sectionAt(layout, anchor ?? 0)
            : layout.headings[chosen ?? read.find()];
        return {
            line: isOpenedInView ? anchor : (heading?.line ?? null),
            section: heading?.text ?? null,
        };
    };

    const contents = {
        activeIndex: Math.max(0, chosen ?? read.index),
        headings: layout.headings,
        onSelect,
    };
    const hasContents = layout.headings.length > 0;
    const anchorChunk = anchor === null ? null : chunkOfLine(layout, anchor);

    return (
        <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col" ref={measure}>
                <ReaderBar back={back}>
                    {hasContents && !isTocBeside ? (
                        <ContentsSheet {...contents} />
                    ) : null}
                    <CopyCitationButton
                        id={research.id}
                        placeNow={citedPlace}
                        title={research.title}
                    />
                </ReaderBar>
                {search && matches.length > 0 ? (
                    <ViewerStrip>
                        <HighlightBar
                            count={matches.length}
                            index={matchIndex}
                            onClear={search.onClear}
                            onNext={() => {
                                stepMatch(1);
                            }}
                            onPrevious={() => {
                                stepMatch(-1);
                            }}
                            query={search.query}
                            status={HighlightStatus.Ready}
                        />
                    </ViewerStrip>
                ) : null}
                <div
                    className="@container-size min-h-0 flex-1 overflow-y-auto outline-none focus-visible:ring-3 focus-visible:ring-focus focus-visible:ring-inset [&_mark[data-current]]:outline-2 [&_mark[data-current]]:outline-foreground"
                    data-slot="research-scroll"
                    ref={scroller}
                    {...scrollRegion(research.title)}
                >
                    <DocumentHead
                        kindLabel={kindLabel}
                        title={research.title}
                        words={words}
                    />
                    <Persian as="div" className="text-[1.0625rem]">
                        {layout.chunks.map((chunk) => (
                            <ChunkSection
                                chunk={chunk}
                                height={heights[chunk.index] ?? 0}
                                highlight={expression}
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
                    {neighbours ? (
                        <DocumentNeighbours neighbours={neighbours} />
                    ) : null}
                </div>
            </div>
            {hasContents && isTocBeside ? (
                <aside className="flex w-72 shrink-0 flex-col border-s">
                    <p className="flex h-12 shrink-0 items-center border-b px-4 text-xs font-medium text-muted-foreground">
                        {tToc('title', {
                            count: format.count(layout.headings.length),
                        })}
                    </p>
                    <ResearchToc {...contents} />
                </aside>
            ) : null}
        </div>
    );
}

function isInside(box: HTMLElement, element: Element): boolean {
    const outer = box.getBoundingClientRect();
    const inner = element.getBoundingClientRect();
    return inner.bottom > outer.top && inner.top < outer.bottom;
}

function matchAt(
    matches: readonly ResearchMatch[],
    anchor: number,
    line: number,
): number {
    const exact = matches.findIndex(
        (match) => match.anchor === anchor && match.line >= line,
    );
    return exact === -1
        ? matches.findIndex((match) => match.anchor === anchor)
        : exact;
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
