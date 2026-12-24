export interface TextBox {
    readonly height: number;
    readonly isRtl: boolean;
    readonly left: number;
    readonly right: number;
    readonly top: number;
}

const LINE_TOLERANCE = 0.5;
const RTL_LETTERS = /[֐-ࣿיִ-﷿ﹰ-\u{FEFF}]/u;

export function isRtlText(text: string): boolean {
    return RTL_LETTERS.test(text);
}

export function readingLines(boxes: readonly TextBox[]): number[][] {
    const byHeight = boxes
        .map((box, index) => ({ box, index }))
        .toSorted((a, b) => middle(a.box) - middle(b.box));
    const lines: { box: TextBox; index: number }[][] = [];
    for (const item of byHeight) {
        const line = lines.at(-1);
        const first = line?.[0];
        if (
            line &&
            first &&
            Math.abs(middle(item.box) - middle(first.box)) <
                Math.max(first.box.height, item.box.height) * LINE_TOLERANCE
        ) {
            line.push(item);
        } else {
            lines.push([item]);
        }
    }
    return lines.map((line) => {
        const isRtl =
            line.filter(({ box }) => box.isRtl).length * 2 > line.length;
        return line
            .toSorted((a, b) =>
                isRtl
                    ? centre(b.box) - centre(a.box)
                    : centre(a.box) - centre(b.box),
            )
            .map(({ index }) => index);
    });
}

function centre(box: TextBox): number {
    return (box.left + box.right) / 2;
}

function middle(box: TextBox): number {
    return box.top + box.height / 2;
}
