import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

import { type Zoom, ZoomPreset } from '~/components/book/viewer/types';

export enum WheelUnit {
    Line = 'line',
    Page = 'page',
    Pixel = 'pixel',
}

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 3;
export const DEFAULT_ZOOM: Zoom = ZoomPreset.Auto;
export const ZOOM_PRESETS: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

const ZOOM_STOPS: readonly number[] = [
    0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3,
];
const STOP_TOLERANCE = 0.005;
const PINCH_SENSITIVITY = 100;
const PINCH_LIMIT = 1.25;
const PERCENT = 100;
const FIT_LABELS: Readonly<Partial<Record<Zoom, MessageKey<'book'>>>> = {
    [ZoomPreset.PageFit]: 'zoom.fitPage',
    [ZoomPreset.PageWidth]: 'zoom.fitWidth',
};
const PRESETS = new Set<string>(Object.values(ZoomPreset));
const PAGE_WIDTH = '170mm';
const PAGE_SHAPE = '170 / 240';
const MAX_AUTO_SCALE = 1.25;
const DOM_DELTA_LINE = 1;
const DOM_DELTA_PAGE = 2;
const WHEEL_UNIT_PIXELS: Record<WheelUnit, number> = {
    [WheelUnit.Line]: 16,
    [WheelUnit.Page]: 800,
    [WheelUnit.Pixel]: 1,
};

export function clampScale(scale: number): number {
    return Math.round(limitScale(scale) * PERCENT) / PERCENT;
}

export function limitScale(scale: number): number {
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function pageWidth(zoom: Zoom, columns: number): string {
    const fitting = `(100cqw - 40px) / ${String(columns)}`;
    switch (zoom) {
        case ZoomPreset.Auto: {
            return `min(${PAGE_WIDTH} * ${String(MAX_AUTO_SCALE)}, ${fitting})`;
        }
        case ZoomPreset.PageFit: {
            return `min((100cqh - 5px) * ${PAGE_SHAPE}, ${fitting})`;
        }
        case ZoomPreset.PageWidth: {
            return `calc(${fitting})`;
        }
        default: {
            return `calc(${PAGE_WIDTH} * ${String(zoom)})`;
        }
    }
}

export function parseZoom(raw: null | string): Zoom {
    if (raw === null) return DEFAULT_ZOOM;
    if (isZoomPreset(raw)) return raw;
    const scale = Number(raw);
    return Number.isFinite(scale) && scale > 0
        ? clampScale(scale)
        : DEFAULT_ZOOM;
}

export function pinchFactor(
    deltaY: number,
    unit: WheelUnit = WheelUnit.Pixel,
): number {
    const factor = Math.exp(
        -(deltaY * WHEEL_UNIT_PIXELS[unit]) / PINCH_SENSITIVITY,
    );
    return Math.min(PINCH_LIMIT, Math.max(1 / PINCH_LIMIT, factor));
}

export function stepZoom(scale: number, direction: -1 | 1): number {
    return direction > 0
        ? (ZOOM_STOPS.find((stop) => stop > scale + STOP_TOLERANCE) ??
              MAX_SCALE)
        : (ZOOM_STOPS.findLast((stop) => stop < scale - STOP_TOLERANCE) ??
              MIN_SCALE);
}

export function wheelUnitOf(deltaMode: number): WheelUnit {
    if (deltaMode === DOM_DELTA_LINE) return WheelUnit.Line;
    return deltaMode === DOM_DELTA_PAGE ? WheelUnit.Page : WheelUnit.Pixel;
}

export function zoomLabel(
    zoom: Zoom,
    scale: number,
    t: Translator<'book'>,
    format: LocaleFormat,
): string {
    const fit = FIT_LABELS[zoom];
    return fit ? t(fit) : format.percent(scale);
}

function isZoomPreset(value: string): value is ZoomPreset {
    return PRESETS.has(value);
}
