import {
    isRtlText,
    readingLines,
    type TextBox,
} from '~/components/book/viewer/readingOrder';

const WORD_SELECTOR = 'span:not(.markedContent)';
const WRAPPER_SELECTOR = 'span.markedContent';
const BREAK_SELECTOR = 'br';
const TAIL_SELECTOR = '.endOfContent';

export function orderTextLayer(layer: HTMLElement): void {
    const words = [...layer.querySelectorAll<HTMLElement>(WORD_SELECTOR)];
    const boxes = words.map((word): TextBox => {
        const { bottom, left, right, top } = word.getBoundingClientRect();
        return {
            height: bottom - top,
            isRtl: isRtlText(word.textContent),
            left,
            right,
            top,
        };
    });
    const tail = layer.querySelector(TAIL_SELECTOR);
    for (const br of layer.querySelectorAll(BREAK_SELECTOR)) br.remove();
    const place = (node: Node) => {
        if (tail) tail.before(node);
        else layer.append(node);
    };
    for (const line of readingLines(boxes)) {
        for (const index of line) {
            const word = words[index];
            if (word) place(word);
        }
        place(layer.ownerDocument.createElement('br'));
    }
    for (const wrapper of layer.querySelectorAll(WRAPPER_SELECTOR)) {
        if (wrapper.childElementCount === 0) wrapper.remove();
    }
}
