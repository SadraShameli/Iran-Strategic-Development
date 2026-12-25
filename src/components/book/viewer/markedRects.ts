export interface MarkRect {
    readonly height: number;
    readonly left: number;
    readonly top: number;
    readonly width: number;
}

interface DrawingCodes {
    readonly constructPath: number;
    readonly restore: number;
    readonly save: number;
    readonly setFillRGBColor: number;
    readonly transform: number;
}

interface Drawings {
    readonly argsArray: readonly unknown[];
    readonly fnArray: readonly number[];
}

interface MarkedLine {
    readonly baseline: number;
    readonly rects: MarkRect[];
}

type Matrix = readonly [number, number, number, number, number, number];

interface Pen {
    readonly color: string;
    readonly matrix: Matrix;
}

const SEARCH_COLOR = '#ffd54f';
const FIRST_PEN: Pen = { color: '', matrix: [1, 0, 0, 1, 0, 0] };
const BASELINE_SHARE = 0.66;
const LINE_TOLERANCE = 1.5;

export function markedRect(
    rects: readonly MarkRect[],
    lines: readonly number[],
    order: number,
): MarkRect | null {
    const waiting: number[] = [];
    let seen = 0;
    for (const line of markedLines(rects)) {
        while ((lines[seen] ?? Infinity) <= line.baseline + LINE_TOLERANCE) {
            waiting.push(seen);
            seen += 1;
        }
        const continued = Math.max(0, line.rects.length - waiting.length);
        const place = waiting.indexOf(order);
        const found = place === -1 ? undefined : line.rects[continued + place];
        if (found) return found;
        waiting.splice(0, line.rects.length - continued);
    }
    return null;
}

export function markRects(
    { argsArray, fnArray }: Drawings,
    codes: DrawingCodes,
    pageHeight: number,
): MarkRect[] {
    const rects: MarkRect[] = [];
    const saved: Pen[] = [];
    let pen = FIRST_PEN;
    for (const [index, code] of fnArray.entries()) {
        const args = argsArray[index];
        if (code === codes.save) saved.push(pen);
        else if (code === codes.restore) pen = saved.pop() ?? FIRST_PEN;
        else if (code === codes.setFillRGBColor) {
            pen = { ...pen, color: colorOf(args) };
        } else if (code === codes.transform && isMatrix(args)) {
            pen = { ...pen, matrix: multiplied(pen.matrix, args) };
        } else if (code === codes.constructPath) {
            const box = pen.color === SEARCH_COLOR ? boxOf(args) : null;
            if (box) rects.push(placed(box, pen.matrix, pageHeight));
        }
    }
    return rects;
}

function boxOf(args: unknown): Float32Array | null {
    const box: unknown = Array.isArray(args) ? args[2] : null;
    return box instanceof Float32Array ? box : null;
}

function colorOf(args: unknown): string {
    const color: unknown = Array.isArray(args) ? args[0] : null;
    return typeof color === 'string' ? color : '';
}

function isMatrix(args: unknown): args is Matrix {
    return (
        Array.isArray(args) &&
        args.length === FIRST_PEN.matrix.length &&
        args.every((value) => typeof value === 'number')
    );
}

function markedLines(rects: readonly MarkRect[]): MarkedLine[] {
    const lines: MarkedLine[] = [];
    const baselineOf = ({ height, top }: MarkRect) =>
        top + height * BASELINE_SHARE;
    const sorted = rects.toSorted((a, b) => baselineOf(a) - baselineOf(b));
    for (const rect of sorted) {
        const baseline = baselineOf(rect);
        const line = lines.at(-1);
        if (line && baseline - line.baseline <= LINE_TOLERANCE) {
            line.rects.push(rect);
        } else {
            lines.push({ baseline, rects: [rect] });
        }
    }
    for (const line of lines) line.rects.sort((a, b) => b.left - a.left);
    return lines;
}

function multiplied(outer: Matrix, inner: Matrix): Matrix {
    const [a, b, c, d, e, f] = outer;
    const [g, h, i, j, k, l] = inner;
    return [
        a * g + c * h,
        b * g + d * h,
        a * i + c * j,
        b * i + d * j,
        a * k + c * l + e,
        b * k + d * l + f,
    ];
}

function placed(
    [x0 = 0, y0 = 0, x1 = 0, y1 = 0]: Float32Array,
    [a, b, c, d, e, f]: Matrix,
    pageHeight: number,
): MarkRect {
    const left = a * x0 + c * y0 + e;
    const right = a * x1 + c * y1 + e;
    const low = b * x0 + d * y0 + f;
    const high = b * x1 + d * y1 + f;
    return {
        height: Math.abs(high - low),
        left: Math.min(left, right),
        top: pageHeight - Math.max(low, high),
        width: Math.abs(right - left),
    };
}
