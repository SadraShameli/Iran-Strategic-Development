import { describe, expect, it } from 'vitest';

import { PdfJsEngine } from '~/components/book/viewer/PdfJsEngine';

describe('PdfJsEngine', () => {
    it('keeps the page geometry left to right inside a right-to-left page', () => {
        const host = document.createElement('div');
        host.dir = 'rtl';

        const stage = new PdfJsEngine(String).createStage(host);

        expect(
            host.querySelector('[data-slot="pdf-stage"]')?.getAttribute('dir'),
        ).toBe('ltr');
        stage.destroy();
        expect(host.childElementCount).toBe(0);
    });
});
