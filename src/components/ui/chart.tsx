'use client';

import * as React from 'react';
import { cn } from 'cn';
import * as RechartsPrimitive from 'recharts';
import type { TooltipValueType } from 'recharts';

import { useDirection } from '~/lib/i18n/useDirection';
import { useFormat } from '~/lib/i18n/useFormat';

const THEMES = { light: '', dark: '.dark' } as const;
const INITIAL_DIMENSION = { width: 320, height: 200 } as const;

type ThemeName = keyof typeof THEMES;
type TooltipNameType = number | string;

export type ChartConfig = Record<
    string,
    {
        label?: React.ReactNode;
        icon?: React.ComponentType;
    } & (
        | { color?: string; theme?: never }
        | { color?: never; theme: Record<ThemeName, string> }
    )
>;

type ChartContextProps = {
    config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
    const context = React.useContext(ChartContext);
    if (!context) {
        throw new Error('useChart must be used within a ChartContainer.');
    }

    return context;
}

function ChartContainer({
    id,
    className,
    children,
    config,
    initialDimension = INITIAL_DIMENSION,
    ...props
}: React.ComponentProps<'div'> & {
    config: ChartConfig;
    children: React.ComponentProps<
        typeof RechartsPrimitive.ResponsiveContainer
    >['children'];
    initialDimension?: {
        width: number;
        height: number;
    };
}) {
    const uniqueId = React.useId();
    const chartId = `chart-${id ?? uniqueId.replaceAll(/[^\w-]/g, '')}`;
    const context = React.useMemo(() => ({ config }), [config]);

    return (
        <ChartContext.Provider value={context}>
            <div
                data-slot="chart"
                data-chart={chartId}
                dir="ltr"
                className={cn(
                    "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
                    className,
                )}
                {...props}
            >
                <ChartStyle id={chartId} config={config} />
                <RechartsPrimitive.ResponsiveContainer
                    initialDimension={initialDimension}
                >
                    {children}
                </RechartsPrimitive.ResponsiveContainer>
            </div>
        </ChartContext.Provider>
    );
}

function chartRule(id: string, config: ChartConfig, theme: ThemeName) {
    const colors = Object.entries(config).flatMap(([key, item]) => {
        const color = item.theme?.[theme] ?? item.color;
        return color ? [`--color-${key}: ${color};`] : [];
    });
    return `${THEMES[theme]} [data-chart=${id}] { ${colors.join(' ')} }`;
}

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
    return (
        <style
            dangerouslySetInnerHTML={{
                __html: [
                    chartRule(id, config, 'light'),
                    chartRule(id, config, 'dark'),
                ].join('\n'),
            }}
        />
    );
}

const ChartTooltip = RechartsPrimitive.Tooltip;

function ChartTooltipContent({
    active,
    payload,
    className,
    indicator = 'dot',
    hideLabel = false,
    hideIndicator = false,
    label,
    labelFormatter,
    labelClassName,
    formatter,
    color,
    nameKey,
    labelKey,
}: React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
    React.ComponentProps<'div'> & {
        hideLabel?: boolean;
        hideIndicator?: boolean;
        indicator?: 'line' | 'dot' | 'dashed';
        nameKey?: string;
        labelKey?: string;
    } & Omit<
        RechartsPrimitive.DefaultTooltipContentProps<
            TooltipValueType,
            TooltipNameType
        >,
        'accessibilityLayer'
    >) {
    const { config } = useChart();
    const direction = useDirection();
    const format = useFormat();

    if (!active || !payload?.length) {
        return null;
    }

    const [first] = payload;
    const labelItem = configItem(
        config,
        first,
        String(labelKey ?? first?.dataKey ?? first?.name ?? 'value'),
    );
    const labelValue =
        !labelKey && typeof label === 'string'
            ? (config[label]?.label ?? label)
            : labelItem?.label;
    const labelText = labelFormatter
        ? labelFormatter(labelValue, payload)
        : labelValue;
    const tooltipLabel =
        hideLabel || !labelText ? null : (
            <div className={cn('font-medium', labelClassName)}>{labelText}</div>
        );
    const nestLabel = payload.length === 1 && indicator !== 'dot';

    return (
        <div
            data-slot="chart-tooltip"
            dir={direction}
            className={cn(
                'grid min-w-32 items-start gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md',
                className,
            )}
        >
            {nestLabel ? null : tooltipLabel}
            <div className="grid gap-1.5">
                {payload
                    .filter((item) => item.type !== 'none')
                    .map((item, index) => {
                        const key = String(
                            nameKey ?? item.name ?? item.dataKey ?? 'value',
                        );
                        const itemConfig = configItem(config, item, key);
                        const indicatorColor =
                            color ?? item.payload?.fill ?? item.color;

                        return (
                            <div
                                key={key}
                                className={cn(
                                    'flex w-full flex-wrap items-stretch gap-2 [&>svg]:size-2.5 [&>svg]:text-muted-foreground',
                                    indicator === 'dot' && 'items-center',
                                )}
                            >
                                {formatter &&
                                item.value !== undefined &&
                                item.name ? (
                                    formatter(
                                        item.value,
                                        item.name,
                                        item,
                                        index,
                                        payload,
                                    )
                                ) : (
                                    <>
                                        {itemConfig?.icon ? (
                                            <itemConfig.icon />
                                        ) : (
                                            !hideIndicator && (
                                                <div
                                                    className={cn(
                                                        'shrink-0 rounded-[2px] border-border bg-(--color-bg)',
                                                        {
                                                            'size-2.5':
                                                                indicator ===
                                                                'dot',
                                                            'w-1':
                                                                indicator ===
                                                                'line',
                                                            'w-0 border-[1.5px] border-dashed bg-transparent':
                                                                indicator ===
                                                                'dashed',
                                                            'my-0.5':
                                                                nestLabel &&
                                                                indicator ===
                                                                    'dashed',
                                                        },
                                                    )}
                                                    style={
                                                        {
                                                            '--color-bg':
                                                                indicatorColor,
                                                            '--color-border':
                                                                indicatorColor,
                                                        } as React.CSSProperties
                                                    }
                                                />
                                            )
                                        )}
                                        <div
                                            className={cn(
                                                'flex flex-1 justify-between gap-3',
                                                nestLabel
                                                    ? 'items-end'
                                                    : 'items-center',
                                            )}
                                        >
                                            <div className="grid gap-1.5">
                                                {nestLabel
                                                    ? tooltipLabel
                                                    : null}
                                                <span className="text-muted-foreground">
                                                    {itemConfig?.label ??
                                                        item.name}
                                                </span>
                                            </div>
                                            {item.value != null && (
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {typeof item.value ===
                                                    'number'
                                                        ? format.count(
                                                              item.value,
                                                          )
                                                        : String(item.value)}
                                                </span>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })}
            </div>
        </div>
    );
}

const ChartLegend = RechartsPrimitive.Legend;

function ChartLegendContent({
    className,
    hideIcon = false,
    payload,
    verticalAlign = 'bottom',
    nameKey,
}: React.ComponentProps<'div'> & {
    hideIcon?: boolean;
    nameKey?: string;
} & RechartsPrimitive.DefaultLegendContentProps) {
    const { config } = useChart();
    const direction = useDirection();

    if (!payload?.length) {
        return null;
    }

    return (
        <div
            data-slot="chart-legend"
            dir={direction}
            className={cn(
                'flex flex-wrap items-center justify-center gap-x-4 gap-y-1',
                verticalAlign === 'top' ? 'pb-3' : 'pt-3',
                className,
            )}
        >
            {payload
                .filter((item) => item.type !== 'none')
                .map((item) => {
                    const key = String(nameKey ?? item.dataKey ?? 'value');
                    const itemConfig = configItem(config, item, key);

                    return (
                        <div
                            key={`${key}-${item.value ?? ''}`}
                            className="flex items-center gap-1.5 [&>svg]:size-3 [&>svg]:text-muted-foreground"
                        >
                            {itemConfig?.icon && !hideIcon ? (
                                <itemConfig.icon />
                            ) : (
                                <div
                                    className="size-2 shrink-0 rounded-[2px]"
                                    style={{ backgroundColor: item.color }}
                                />
                            )}
                            {itemConfig?.label}
                        </div>
                    );
                })}
        </div>
    );
}

function configItem(config: ChartConfig, item: unknown, key: string) {
    const named =
        textField(item, key) ?? textField(objectField(item, 'payload'), key);
    return (named === undefined ? undefined : config[named]) ?? config[key];
}

function objectField(value: unknown, key: string): unknown {
    return typeof value === 'object' && value !== null
        ? Reflect.get(value, key)
        : undefined;
}

function textField(value: unknown, key: string): string | undefined {
    const field = objectField(value, key);
    return typeof field === 'string' ? field : undefined;
}

export {
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartStyle,
    ChartTooltip,
    ChartTooltipContent,
};
