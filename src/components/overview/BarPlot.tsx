'use client';

import type { ReactNode } from 'react';

import { BarChart, XAxis, YAxis } from 'recharts';

import { type ChartConfig, ChartContainer } from '~/components/ui/chart';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

export interface BarPlotProps {
    readonly children: ReactNode;
    readonly config: ChartConfig;
    readonly longest: number;
    readonly rows: readonly PlotRow[];
    readonly tipSpace?: number;
}

interface PlotRow {
    readonly key: string;
}

const BAR_SIZE = 10;

export function BarPlot({
    children,
    config,
    longest,
    rows,
    tipSpace = 0,
}: BarPlotProps) {
    const isMirrored = useDirection() === TextDirection.RightToLeft;
    return (
        <ChartContainer
            aria-hidden
            className="aspect-auto size-full"
            config={config}
        >
            <BarChart
                accessibilityLayer={false}
                barSize={BAR_SIZE}
                data={[...rows]}
                layout="vertical"
                margin={{
                    bottom: 0,
                    left: isMirrored ? tipSpace : 0,
                    right: isMirrored ? 0 : tipSpace,
                    top: 0,
                }}
            >
                <XAxis
                    domain={[0, longest]}
                    hide
                    reversed={isMirrored}
                    type="number"
                />
                <YAxis dataKey="key" hide type="category" />
                {children}
            </BarChart>
        </ChartContainer>
    );
}
