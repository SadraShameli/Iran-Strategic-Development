import { describe, expect, it } from 'vitest';

import { errorResponse, leftResponse } from '~/app/api/book/http';

describe('an answer that says what went wrong', () => {
    it.each([
        ['with its reason', errorResponse(404, 'gone')],
        ['without a body', errorResponse(404, 'gone', { hasBody: false })],
        ['to a visitor who left', leftResponse()],
    ])('is never kept by the browser, %s', (_, response) => {
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('tells the reason, unless only the headers were asked for', async () => {
        const told = errorResponse(404, 'gone');
        const silent = errorResponse(404, 'gone', { hasBody: false });

        expect(await told.json()).toEqual({ error: 'gone' });
        expect(await silent.text()).toBe('');
    });
});
