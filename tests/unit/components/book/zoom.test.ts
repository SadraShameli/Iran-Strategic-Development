import { describe, expect, it } from 'vitest';

import { type Zoom, ZoomPreset } from '~/components/book/viewer/types';
import {
    clampScale,
    limitScale,
    MAX_SCALE,
    MIN_SCALE,
    pageWidth,
    parseZoom,
    pinchFactor,
    stepZoom,
    WheelUnit,
    wheelUnitOf,
    zoomLabel,
} from '~/components/book/viewer/zoom';
import { signOnTheLeft } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { textIn } from '~/lib/i18n/textIn';

function labelIn(locale: Locale, zoom: Zoom, scale: number): string {
    return zoomLabel(
        zoom,
        scale,
        textIn(locale, 'book'),
        new LocaleFormat(locale, textIn(locale, 'common.format')),
    );
}

describe('pageWidth', () => {
    it('gives the page the size the viewer will give it', () => {
        expect(pageWidth(ZoomPreset.Auto, 1)).toBe(
            'min(170mm * 1.25, (100cqw - 40px) / 1)',
        );
        expect(pageWidth(ZoomPreset.PageWidth, 2)).toBe(
            'calc((100cqw - 40px) / 2)',
        );
        expect(pageWidth(ZoomPreset.PageFit, 1)).toBe(
            'min((100cqh - 5px) * 170 / 240, (100cqw - 40px) / 1)',
        );
        expect(pageWidth(1.5, 1)).toBe('calc(170mm * 1.5)');
    });
});

describe('clampScale', () => {
    it('keeps the scale between 50% and 300%', () => {
        expect(clampScale(0.1)).toBe(MIN_SCALE);
        expect(clampScale(9)).toBe(MAX_SCALE);
        expect(clampScale(1.234)).toBe(1.23);
    });
});

describe('limitScale', () => {
    it('keeps the scale within the limits without rounding it', () => {
        expect(limitScale(0.1)).toBe(MIN_SCALE);
        expect(limitScale(9)).toBe(MAX_SCALE);
        expect(limitScale(1.0041)).toBe(1.0041);
    });
});

describe('stepZoom', () => {
    it('moves to the next stop up or down from any scale', () => {
        expect(stepZoom(1, 1)).toBe(1.1);
        expect(stepZoom(1, -1)).toBe(0.9);
        expect(stepZoom(1.17, 1)).toBe(1.25);
        expect(stepZoom(1.17, -1)).toBe(1.1);
    });

    it('stops at the limits', () => {
        expect(stepZoom(3, 1)).toBe(3);
        expect(stepZoom(0.5, -1)).toBe(0.5);
    });
});

describe('zoomLabel', () => {
    it('names the fit modes and shows a percentage for a scale', () => {
        expect(labelIn(Locale.English, ZoomPreset.PageWidth, 1.42)).toBe(
            'Fit width',
        );
        expect(labelIn(Locale.English, ZoomPreset.PageFit, 0.8)).toBe(
            'Fit page',
        );
        expect(labelIn(Locale.English, ZoomPreset.Auto, 1.25)).toBe('125%');
        expect(labelIn(Locale.English, 1.5, 1.5)).toBe('150%');
    });

    it('names them in Persian with Persian digits', () => {
        expect(labelIn(Locale.Persian, ZoomPreset.PageFit, 0.8)).toBe(
            'کل صفحه',
        );
        expect(labelIn(Locale.Persian, 1.5, 1.5)).toBe(
            signOnTheLeft('۱۵۰', '٪'),
        );
    });
});

describe('parseZoom', () => {
    it('round-trips presets and scales', () => {
        expect(parseZoom(ZoomPreset.PageFit)).toBe(ZoomPreset.PageFit);
        expect(parseZoom('1.75')).toBe(1.75);
    });

    it.each([null, '', 'huge', 'NaN', '-1'])(
        'falls back to automatic zoom for %j',
        (raw) => {
            expect(parseZoom(raw)).toBe(ZoomPreset.Auto);
        },
    );

    it('clamps a stored scale that is out of range', () => {
        expect(parseZoom('7')).toBe(MAX_SCALE);
    });
});

describe('pinchFactor', () => {
    it('zooms in when the fingers spread and out when they pinch', () => {
        expect(pinchFactor(-10)).toBeGreaterThan(1);
        expect(pinchFactor(10)).toBeLessThan(1);
        expect(pinchFactor(0)).toBe(1);
    });

    it('limits a single wheel notch to a gentle step', () => {
        expect(pinchFactor(-100)).toBe(1.25);
        expect(pinchFactor(100)).toBe(0.8);
        expect(pinchFactor(-10_000)).toBe(1.25);
    });

    it('reads line and page wheel deltas as pixels', () => {
        expect(pinchFactor(-1, WheelUnit.Line)).toBeCloseTo(
            pinchFactor(-16),
            9,
        );
        expect(pinchFactor(1, WheelUnit.Page)).toBe(0.8);
    });

    it('names the unit of a wheel event', () => {
        expect([0, 1, 2, 7].map((mode) => wheelUnitOf(mode))).toEqual([
            WheelUnit.Pixel,
            WheelUnit.Line,
            WheelUnit.Page,
            WheelUnit.Pixel,
        ]);
    });
});
