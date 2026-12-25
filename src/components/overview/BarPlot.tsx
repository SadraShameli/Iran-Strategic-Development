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
    readonly row: object;
    readonly tipSpace?: number;
}

const BAR_SIZE = 10;

export function BarPlot({
    children,
    config,
    longest,
    row,
    tipSpace = 0,
}: BarPlotProps) {
    const isMirrored = useDirection() === TextDirection.RightToLeft;
    return (
        <ChartContainer
            className="aspect-auto h-full min-w-0 flex-1"
            config={config}
        >
            <BarChart
                accessibilityLayer={false}
                barSize={BAR_SIZE}
                data={[row]}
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
