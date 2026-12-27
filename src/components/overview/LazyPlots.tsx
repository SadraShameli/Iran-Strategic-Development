'use client';

import type {
    LengthPlotProps,
    ProgressPlotProps,
} from '~/components/overview/OverviewPlots';

import { useLazyPart } from '~/hooks/useLazyPart';
import { LazyPart, PartState } from '~/lib/request/LazyPart';

export const overviewPlots = new LazyPart(
    () => import('~/components/overview/OverviewPlots'),
);

export function LengthPlot(props: LengthPlotProps) {
    const plots = useLazyPart(overviewPlots);
    if (plots.state !== PartState.Ready) return <PlotSpace />;
    const { LengthPlot: Plot } = plots.part;
    return <Plot {...props} />;
}

export function ProgressPlot(props: ProgressPlotProps) {
    const plots = useLazyPart(overviewPlots);
    if (plots.state !== PartState.Ready) return <PlotSpace />;
    const { ProgressPlot: Plot } = plots.part;
    return <Plot {...props} />;
}

function PlotSpace() {
    return <span className="h-full min-w-0 flex-1" />;
}
