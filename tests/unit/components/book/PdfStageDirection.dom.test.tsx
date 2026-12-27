import { describe, expect, it } from 'vitest';

import { PdfJsEngine } from '~/components/book/viewer/PdfJsEngine';

function stageOf(host: HTMLElement): HTMLElement | null {
    return host.querySelector<HTMLElement>('[data-slot="pdf-stage"]');
}

describe('PdfJsEngine', () => {
    it('keeps the page geometry left to right inside a right-to-left page', () => {
        const host = document.createElement('div');
        host.dir = 'rtl';

        const stage = new PdfJsEngine(String, 'Pages').createStage(host);

        expect(stageOf(host)?.getAttribute('dir')).toBe('ltr');
        stage.destroy();
        expect(host.childElementCount).toBe(0);
    });

    it('lets Tab reach the scrolling pages as one named part', () => {
        const host = document.createElement('div');

        const stage = new PdfJsEngine(String, 'Pages').createStage(host);

        expect(stageOf(host)?.tabIndex).toBe(0);
        expect(stageOf(host)?.getAttribute('role')).toBe('region');
        expect(stageOf(host)?.ariaLabel).toBe('Pages');
        stage.destroy();
    });
});
