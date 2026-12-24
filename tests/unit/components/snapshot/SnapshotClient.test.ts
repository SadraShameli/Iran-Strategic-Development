import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    SnapshotClient,
    SnapshotStatus,
    type VisibilitySource,
} from '~/components/snapshot/SnapshotClient';

import { sampleSnapshot, VERSION_B } from '../fixtures';

const URL = '/api/book/snapshot';
const INTERVAL = 1000;

class FakeVisibility implements VisibilitySource {
    #isHidden = false;
    readonly #listeners = new Set<() => void>();

    isHidden(): boolean {
        return this.#isHidden;
    }

    onChange(listener: () => void): () => void {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    }

    set(isHidden: boolean): void {
        this.#isHidden = isHidden;
        for (const listener of this.#listeners) listener();
    }
}

function headerOf(call: Parameters<typeof fetch>, name: string): null | string {
    return new Headers(call[1]?.headers).get(name);
}

function json(body: unknown, etag: string): Response {
    return Response.json(body, {
        headers: { 'content-type': 'application/json', etag },
        status: 200,
    });
}

function status(code: number): Response {
    return new Response(null, { status: code });
}

describe('SnapshotClient', () => {
    let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
    let visibility: FakeVisibility;
    let client: SnapshotClient;

    beforeEach(() => {
        vi.useFakeTimers();
        fetchMock = vi.fn<typeof fetch>();
        visibility = new FakeVisibility();
        client = new SnapshotClient({
            fetch: fetchMock,
            intervalMs: INTERVAL,
            url: URL,
            visibility,
        });
    });

    afterEach(() => {
        client.stop();
        vi.useRealTimers();
    });

    it('starts in the loading state', () => {
        expect(client.getState()).toEqual({
            etag: null,
            snapshot: null,
            status: SnapshotStatus.Loading,
        });
    });

    it('loads the snapshot on start and remembers its ETag', async () => {
        fetchMock.mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'));

        client.start();
        await vi.advanceTimersByTimeAsync(0);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0]?.[0]).toBe(URL);
        expect(fetchMock.mock.calls[0]?.[1]?.cache).toBe('no-store');
        expect(client.getState()).toEqual({
            etag: '"v1"',
            snapshot: sampleSnapshot(),
            status: SnapshotStatus.Ready,
        });
    });

    it('revalidates with If-None-Match and keeps the same state on 304', async () => {
        fetchMock
            .mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'))
            .mockResolvedValueOnce(status(304));
        const listener = vi.fn();
        client.subscribe(listener);

        client.start();
        await vi.advanceTimersByTimeAsync(0);
        const ready = client.getState();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(fetchMock).toHaveBeenCalledTimes(2);
        const second = fetchMock.mock.calls[1];
        expect(second && headerOf(second, 'if-none-match')).toBe('"v1"');
        expect(client.getState()).toBe(ready);
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('replaces the snapshot when the ETag changes and notifies subscribers', async () => {
        const next = sampleSnapshot({ version: VERSION_B });
        fetchMock
            .mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'))
            .mockResolvedValueOnce(json(next, '"v2"'));
        const listener = vi.fn();
        client.subscribe(listener);

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(listener).toHaveBeenCalledTimes(2);
        expect(client.getState().etag).toBe('"v2"');
        expect(client.getState().snapshot?.version).toBe(VERSION_B);
    });

    it('reports a missing snapshot on 404', async () => {
        fetchMock.mockResolvedValueOnce(status(404));

        client.start();
        await vi.advanceTimersByTimeAsync(0);

        expect(client.getState()).toEqual({
            etag: null,
            snapshot: null,
            status: SnapshotStatus.Missing,
        });
    });

    it('keeps the last good snapshot when the server is unreachable', async () => {
        fetchMock
            .mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'))
            .mockRejectedValueOnce(new TypeError('fetch failed'));

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(client.getState()).toEqual({
            etag: '"v1"',
            snapshot: sampleSnapshot(),
            status: SnapshotStatus.Unreachable,
        });
    });

    it('keeps the last good snapshot when the payload is not a valid snapshot', async () => {
        fetchMock
            .mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'))
            .mockResolvedValueOnce(json({ schemaVersion: 99 }, '"v2"'));

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(client.getState().status).toBe(SnapshotStatus.Unreachable);
        expect(client.getState().snapshot).toEqual(sampleSnapshot());
        expect(client.getState().etag).toBe('"v1"');
    });

    it('recovers after the server comes back', async () => {
        fetchMock
            .mockRejectedValueOnce(new TypeError('fetch failed'))
            .mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'));

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(client.getState().status).toBe(SnapshotStatus.Ready);
    });

    it('pauses while the tab is hidden and refreshes as soon as it is visible', async () => {
        fetchMock.mockImplementation(() =>
            Promise.resolve(json(sampleSnapshot(), '"v1"')),
        );
        client.start();
        await vi.advanceTimersByTimeAsync(0);

        visibility.set(true);
        await vi.advanceTimersByTimeAsync(INTERVAL * 5);
        expect(fetchMock).toHaveBeenCalledTimes(1);

        visibility.set(false);
        await vi.advanceTimersByTimeAsync(0);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('does not start polling while hidden', async () => {
        visibility.set(true);
        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL * 3);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('never overlaps requests', async () => {
        const pending = Promise.withResolvers<Response>();
        fetchMock.mockImplementationOnce(() => pending.promise);

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL * 5);
        await client.refresh();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        pending.resolve(json(sampleSnapshot(), '"v1"'));
        await vi.advanceTimersByTimeAsync(0);
        expect(client.getState().status).toBe(SnapshotStatus.Ready);
    });

    it('aborts the request in flight and stops polling on stop', async () => {
        fetchMock.mockImplementation(
            (_input, init) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => {
                        reject(new DOMException('aborted', 'AbortError'));
                    });
                }),
        );
        const listener = vi.fn();
        client.subscribe(listener);

        client.start();
        await vi.advanceTimersByTimeAsync(0);
        client.stop();
        await vi.advanceTimersByTimeAsync(INTERVAL * 3);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
        expect(listener).not.toHaveBeenCalled();
        expect(client.getState().status).toBe(SnapshotStatus.Loading);
    });

    it('stops notifying a listener after it unsubscribes', async () => {
        fetchMock.mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'));
        const listener = vi.fn();
        const unsubscribe = client.subscribe(listener);
        unsubscribe();

        client.start();
        await vi.advanceTimersByTimeAsync(0);

        expect(listener).not.toHaveBeenCalled();
    });
});
