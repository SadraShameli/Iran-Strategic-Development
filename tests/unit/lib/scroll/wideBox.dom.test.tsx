import { afterEach, describe, expect, it } from 'vitest';

import { isOutOfWideBox, showInWideBox } from '~/lib/scroll/wideBox';

function tableIn(box: HTMLElement): HTMLElement {
    box.innerHTML =
        '<table><thead><tr><th>a</th></tr></thead><tbody><tr id="row"><td>b</td></tr></tbody></table>';
    document.body.append(box);
    const [head, row] = [
        box.querySelector('thead'),
        box.querySelector<HTMLElement>('#row'),
    ];
    if (!head || !row) throw new Error('no table');
    box.getBoundingClientRect = () => new DOMRect(0, 100, 300, 200);
    head.getBoundingClientRect = () => new DOMRect(0, 100, 300, 30);
    row.getBoundingClientRect = () =>
        new DOMRect(0, 500 - box.scrollTop, 300, 40);
    return row;
}

describe('a table that scrolls in its own box', () => {
    afterEach(() => {
        document.body.replaceChildren();
    });

    it('brings a hidden row under the heading row, and leaves it there', () => {
        const box = document.createElement('div');
        box.dataset.wide = 'true';
        const row = tableIn(box);
        expect(isOutOfWideBox(row)).toBe(true);

        showInWideBox(row);
        expect(box.scrollTop).toBe(370);
        expect(isOutOfWideBox(row)).toBe(false);

        showInWideBox(row);
        expect(box.scrollTop).toBe(370);
    });

    it('leaves a table alone that fits in the text', () => {
        const box = document.createElement('div');
        const row = tableIn(box);

        showInWideBox(row);

        expect(isOutOfWideBox(row)).toBe(false);
        expect(box.scrollTop).toBe(0);
    });
});
