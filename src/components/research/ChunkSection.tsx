'use client';

import { memo } from 'react';

import type { ResearchChunk } from '~/lib/book/research/researchLayout';

import { ResearchGroups } from '~/components/research/ResearchMarkdown';

export interface ChunkSectionProps {
    readonly chunk: ResearchChunk;
    readonly height: number;
    readonly highlight: null | RegExp;
    readonly isMaterialized: boolean;
    readonly observe: (element: HTMLElement | null) => (() => void) | undefined;
    readonly onHeading: (heading: number, element: HTMLElement | null) => void;
    readonly target: null | number;
}

export const ChunkSection = memo(function ChunkSection({
    chunk,
    height,
    highlight,
    isMaterialized,
    observe,
    onHeading,
    target,
}: ChunkSectionProps) {
    return isMaterialized ? (
        <section
            className="flow-root px-4 first:pt-6 first:*:first:mt-0 last:pb-6 @2xl:px-6"
            data-chunk={chunk.index}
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
            style={{ height: `${String(height)}px` }}
        />
    );
});
