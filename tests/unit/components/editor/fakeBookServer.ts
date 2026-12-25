import { vi } from 'vitest';

import { BookApi } from '~/components/editor/BookApi';
import { type BuildInfo, BuildState } from '~/lib/book/snapshot';

export const NEXT_MANIFEST_SHA = 'b'.repeat(64);

export interface SentRequest {
    readonly body: unknown;
    readonly method: string;
    readonly url: string;
}

export function buildResponse(
    state: BuildState,
    diagnostics: BuildInfo['diagnostics'] = [],
): Response {
    const build: BuildInfo = {
        diagnostics,
        durationMs: 320,
        finishedAt: '2026-10-10T08:00:00.000Z',
        state,
    };
    return Response.json({ build });
}

export function fakeBookServer(
    respond: (request: SentRequest) => null | Response = () => null,
    onOrder: (sha: string) => void = () => undefined,
): { readonly api: BookApi; readonly sent: SentRequest[] } {
    const sent: SentRequest[] = [];
    const api = new BookApi(
        vi.fn(async (input: string, init?: RequestInit) => {
            const body: unknown =
                typeof init?.body === 'string' ? JSON.parse(init.body) : null;
            const request = { body, method: init?.method ?? 'GET', url: input };
            sent.push(request);
            const response = respond(request) ?? defaultResponse(request);
            const order = await orderIn(response);
            if (order !== null) onOrder(order);
            return response;
        }),
    );
    return { api, sent };
}

function defaultResponse(request: SentRequest): Response {
    return request.url === '/api/book/build'
        ? buildResponse(BuildState.Succeeded)
        : Response.json({ manifestSha: NEXT_MANIFEST_SHA });
}

async function orderIn(response: Response): Promise<null | string> {
    if (!response.ok) return null;
    const body: unknown = await response.clone().json();
    return typeof body === 'object' &&
        body !== null &&
        'manifestSha' in body &&
        typeof body.manifestSha === 'string'
        ? body.manifestSha
        : null;
}
