import { describe, expect, it } from 'vitest';

import { orderTextLayer } from '~/components/book/viewer/orderTextLayer';

const HEADING_NUMBER =
    '<span class="markedContent" id="mc3"><br><span dir="ltr" style="left: 87%">۱</span></span>';
const HEADING_TEXT = `<span class="markedContent" id="mc4">
    <span class="markedContent"><span dir="rtl" style="left: 64%">آغاز</span></span>
    <span class="markedContent"><span dir="ltr" style="left: 68%"> </span><span dir="rtl" style="left: 69%">یک</span></span>
    <span class="markedContent"><span dir="ltr" style="left: 73%"> </span><span dir="ltr" style="left: 86%">.</span></span>
</span>`;

function textLayer(...runs: readonly string[]): HTMLElement {
    const layer = document.createElement('div');
    layer.innerHTML = `${runs.join('')}<div class="endOfContent"></div>`;
    return layer;
}

function run(layer: HTMLElement, id: string): Element | null {
    return layer.querySelector(`#${id}`);
}

describe('orderTextLayer', () => {
    it('reads a right-to-left run from its right edge', () => {
        const layer = textLayer(HEADING_NUMBER, HEADING_TEXT);

        orderTextLayer(layer);

        expect(layer.textContent).toBe('۱. یک آغاز');
    });

    it('keeps every run the headings, tables and links point at', () => {
        const layer = textLayer(HEADING_NUMBER, HEADING_TEXT);

        orderTextLayer(layer);

        expect(run(layer, 'mc3')?.textContent).toBe('۱');
        expect(run(layer, 'mc4')?.textContent).toBe('. یک آغاز');
        expect(layer.lastElementChild?.className).toBe('endOfContent');
    });

    it('leaves a left-to-right run as it is', () => {
        const layer = textLayer(
            '<span class="markedContent" id="mc1"><span dir="ltr" style="left: 10%">two</span><span dir="ltr" style="left: 20%"> words</span></span>',
        );

        orderTextLayer(layer);

        expect(layer.textContent).toBe('two words');
    });

    it('starts a new line before the words of the run', () => {
        const layer = textLayer(
            '<span class="markedContent" id="mc2"><span class="markedContent"><br><span dir="rtl" style="left: 10%">دوم</span></span><span class="markedContent"><span dir="rtl" style="left: 20%">واژه</span></span></span>',
        );

        orderTextLayer(layer);

        expect(
            [...(run(layer, 'mc2')?.children ?? [])].map(
                ({ tagName, textContent }) => textContent || tagName,
            ),
        ).toEqual(['BR', 'واژه', 'دوم']);
    });

    it('keeps the order when the page is drawn again at another size', () => {
        const layer = textLayer(HEADING_NUMBER, HEADING_TEXT);

        orderTextLayer(layer);
        orderTextLayer(layer);

        expect(layer.textContent).toBe('۱. یک آغاز');
    });
});
