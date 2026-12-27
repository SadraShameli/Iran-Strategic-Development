'use client';

import {
    Bar,
    type BarShapeProps,
    BarStack,
    LabelList,
    Rectangle,
} from 'recharts';

import type { ChapterLength } from '~/lib/book/overview/chapterLengths';
import type { PartProgress } from '~/lib/book/overview/partProgress';

import { BarPlot } from '~/components/overview/BarPlot';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';
import { useFormat } from '~/lib/i18n/useFormat';

export interface LengthPlotProps {
    readonly longest: number;
    readonly row: Pick<ChapterLength, 'key' | 'words'>;
}

export interface ProgressPlotProps {
    readonly longest: number;
    readonly row: Pick<PartProgress, 'key' | 'planned' | 'written'>;
}

const WORDS_COLOR = { words: { color: 'var(--foreground)' } };
const VALUE_SPACE = 56;
const SHORTEST_BAR = 2;

const PROGRESS_COLORS = {
    planned: { color: 'var(--input)' },
    written: { color: 'var(--foreground)' },
};

const SEGMENT_GAP = 2;

const TIP_RADIUS: Record<TextDirection, [number, number, number, number]> = {
    [TextDirection.LeftToRight]: [0, 3, 3, 0],
    [TextDirection.RightToLeft]: [3, 0, 0, 3],
};

export function LengthPlot({ longest, row }: LengthPlotProps) {
    const format = useFormat();
    return (
        <BarPlot
            config={WORDS_COLOR}
            longest={longest}
            row={row}
            tipSpace={VALUE_SPACE}
        >
            <Bar
                dataKey="words"
                fill="var(--color-words)"
                isAnimationActive={false}
                minPointSize={SHORTEST_BAR}
                radius={[0, 3, 3, 0]}
            >
                <LabelList
                    dataKey="words"
                    fill="var(--foreground)"
                    formatter={(value) =>
                        typeof value === 'number' ? format.count(value) : value
                    }
                    offset={8}
                    position="right"
                />
            </Bar>
        </BarPlot>
    );
}

export function ProgressPlot({ longest, row }: ProgressPlotProps) {
    const direction = useDirection();
    return (
        <BarPlot config={PROGRESS_COLORS} longest={longest} row={row}>
            <BarStack radius={TIP_RADIUS[direction]}>
                <Bar
                    dataKey="written"
                    fill="var(--color-written)"
                    isAnimationActive={false}
                    shape={(bar: BarShapeProps) => (
                        <Rectangle
                            {...bar}
                            width={
                                row.planned > 0 ? withGap(bar.width) : bar.width
                            }
                        />
                    )}
                />
                <Bar
                    dataKey="planned"
                    fill="var(--color-planned)"
                    isAnimationActive={false}
                />
            </BarStack>
        </BarPlot>
    );
}

function withGap(width: number): number {
    return Math.sign(width) * Math.max(0, Math.abs(width) - SEGMENT_GAP);
}
