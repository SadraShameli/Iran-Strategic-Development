import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { printPdf } from '~/components/book/printPdf';
import { FailureKind } from '~/lib/request/requestFailure';

const HREF = '/api/book/pdf/abc';

function frames(): HTMLIFrameElement[] {
    return [...document.querySelectorAll('iframe')];
}

describe('printPdf', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockReturnValue();
    });

    afterEach(() => {
        document.body.replaceChildren();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('puts the book in one hidden frame, however often it is printed', async () => {
        vi.stubGlobal('fetch', () => Promise.resolve(new Response('pdf')));

        await printPdf(HREF, 'Print the book');
        await printPdf(HREF, 'Print the book');

        expect(frames()).toHaveLength(1);
        expect(frames()[0]?.getAttribute('src')).toBe(HREF);
        expect(frames()[0]?.title).toBe('Print the book');
    });

    it('prints nothing when the server refuses', async () => {
        vi.stubGlobal('fetch', () =>
            Promise.resolve(new Response('{}', { status: 401 })),
        );

        await expect(printPdf(HREF, 'Print the book')).rejects.toMatchObject({
            kind: FailureKind.SignedOut,
        });
        expect(frames()).toEqual([]);
    });
});
