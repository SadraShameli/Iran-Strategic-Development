'use client';

import dynamic from 'next/dynamic';

export const LengthPlot = dynamic(
    async () => {
        const plots = await loadPlots();
        return plots?.LengthPlot ?? PlotSpace;
    },
    { loading: PlotSpace },
);

export const ProgressPlot = dynamic(
    async () => {
        const plots = await loadPlots();
        return plots?.ProgressPlot ?? PlotSpace;
    },
    { loading: PlotSpace },
);

export async function loadPlots() {
    try {
        return await import('~/components/overview/OverviewPlots');
    } catch {
        return null;
    }
}

function PlotSpace() {
    return <span className="h-full min-w-0 flex-1" />;
}
