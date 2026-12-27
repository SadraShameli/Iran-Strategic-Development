import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleSnapshot, VERSION_B } from '~tests/unit/components/fixtures';

import {
    orderToEdit,
    SnapshotClient,
    SnapshotStatus,
    type VisibilitySource,
} from '~/components/snapshot/SnapshotClient';
import { BUILDING_HEADER, ORDER_HEADER } from '~/lib/book/snapshot';

const URL = '/api/book/snapshot';
const INTERVAL = 5000;
const BUILDING_INTERVAL = 1000;
const LONGEST_SILENCE = 5000;
const ETAG = '"v1"';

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

function json(body: unknown, etag: string): Response {
    return Response.json(body, {
        headers: { 'content-type': 'application/json', etag },
        status: 200,
    });
}

function orderAnswer(server: {
    readonly shown: string;
    readonly stored: string;
}): Response {
    return Response.json(sampleSnapshot({ manifestSha: server.shown }), {
        headers: { etag: `"${server.shown}"`, [ORDER_HEADER]: server.stored },
    });
}

function silent(_input: unknown, init?: RequestInit): Promise<Response> {
    return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as DOMException);
        });
    });
}

function status(code: number): Response {
    return new Response(null, { status: code });
}

function unchanged(headers: Record<string, string> = {}): Response {
    return new Response('a stored copy that nobody reads', {
        headers: { etag: ETAG, ...headers },
    });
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
            buildingIntervalMs: BUILDING_INTERVAL,
            fetch: fetchMock,
            idleIntervalMs: INTERVAL,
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
            isBuilding: false,
            member: null,
            snapshot: null,
            status: SnapshotStatus.Loading,
            storedOrder: null,
        });
    });

    it('loads the snapshot on start and remembers its ETag', async () => {
        fetchMock.mockResolvedValueOnce(json(sampleSnapshot(), '"v1"'));

        client.start();
        await vi.advanceTimersByTimeAsync(0);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0]?.[0]).toBe(URL);
        expect(fetchMock.mock.calls[0]?.[1]?.cache).toBe('no-cache');
        expect(client.getState()).toEqual({
            etag: '"v1"',
            isBuilding: false,
            member: null,
            snapshot: sampleSnapshot(),
            status: SnapshotStatus.Ready,
            storedOrder: null,
        });
    });

    it('leaves asking for changes to the browser, and an unchanged book unread', async () => {
        const second = unchanged();
        fetchMock
            .mockResolvedValueOnce(json(sampleSnapshot(), ETAG))
            .mockResolvedValueOnce(second);
        const listener = vi.fn();
        client.subscribe(listener);

        client.start();
        await vi.advanceTimersByTimeAsync(0);
        const ready = client.getState();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(fetchMock).toHaveBeenCalledTimes(2);
        const asked = new Headers(fetchMock.mock.calls[1]?.[1]?.headers);
        expect(asked.has('if-none-match')).toBe(false);
        expect(client.getState()).toBe(ready);
        expect(listener).toHaveBeenCalledTimes(1);
        await expect(second.text()).rejects.toThrow();
    });

    it('reads every answer without an ETag', async () => {
        fetchMock
            .mockResolvedValueOnce(Response.json(sampleSnapshot()))
            .mockResolvedValueOnce(
                Response.json(sampleSnapshot({ version: VERSION_B })),
            );

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL);

        expect(client.getState().snapshot?.version).toBe(VERSION_B);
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

    it('hears from an unchanged answer that a build runs, and that it ended', async () => {
        fetchMock
            .mockResolvedValueOnce(json(sampleSnapshot(), ETAG))
            .mockResolvedValueOnce(unchanged({ [BUILDING_HEADER]: 'true' }))
            .mockResolvedValueOnce(unchanged({ [BUILDING_HEADER]: 'false' }));

        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL);
        expect(client.getState().isBuilding).toBe(true);
        expect(client.getState().snapshot).not.toBeNull();
        await vi.advanceTimersByTimeAsync(BUILDING_INTERVAL);

        expect(client.getState().isBuilding).toBe(false);
    });

    it('asks often while a build runs and seldom when nothing happens', async () => {
        const server = { isBuilding: true };
        fetchMock.mockImplementation(() =>
            Promise.resolve(
                unchanged({ [BUILDING_HEADER]: String(server.isBuilding) }),
            ),
        );
        fetchMock.mockResolvedValueOnce(json(sampleSnapshot(), ETAG));
        client.start();
        await vi.advanceTimersByTimeAsync(INTERVAL - 1);
        expect(fetchMock).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1);
        await vi.advanceTimersByTimeAsync(BUILDING_INTERVAL * 3);
        expect(fetchMock).toHaveBeenCalledTimes(5);

        server.isBuilding = false;
        await vi.advanceTimersByTimeAsync(BUILDING_INTERVAL);
        expect(fetchMock).toHaveBeenCalledTimes(6);
        await vi.advanceTimersByTimeAsync(INTERVAL - 1);
        expect(fetchMock).toHaveBeenCalledTimes(6);
        await vi.advanceTimersByTimeAsync(1);
        expect(fetchMock).toHaveBeenCalledTimes(7);
    });

    it('asks again at once on a reload and drops the answer it was waiting for', async () => {
        const next = sampleSnapshot({ version: VERSION_B });
        const late: { answer?: (response: Response) => void } = {};
        fetchMock
            .mockReturnValueOnce(
                new Promise((resolve) => {
                    late.answer = resolve;
                }),
            )
            .mockResolvedValueOnce(json(next, '"v2"'));
        client.start();

        await client.reload();
        late.answer?.(json(sampleSnapshot(), '"v1"'));
        await vi.advanceTimersByTimeAsync(0);

        expect(client.getState().snapshot?.version).toBe(VERSION_B);
        expect(client.getState().etag).toBe('"v2"');
    });

    it('reports a missing snapshot on 404', async () => {
        fetchMock.mockResolvedValueOnce(status(404));

        client.start();
        await vi.advanceTimersByTimeAsync(0);

        expect(client.getState()).toEqual({
            etag: null,
            isBuilding: false,
            member: null,
            snapshot: null,
            status: SnapshotStatus.Missing,
            storedOrder: null,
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
            isBuilding: false,
            member: null,
            snapshot: sampleSnapshot(),
            status: SnapshotStatus.Unreachable,
            storedOrder: null,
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

    it('gives a silent server up after 5 seconds and asks again', async () => {
        fetchMock
            .mockImplementationOnce(silent)
            .mockResolvedValueOnce(json(sampleSnapshot(), ETAG));

        client.start();
        await vi.advanceTimersByTimeAsync(LONGEST_SILENCE - 1);
        await client.refresh();
        expect(client.getState().status).toBe(SnapshotStatus.Loading);
        await vi.advanceTimersByTimeAsync(1);
        expect(client.getState().status).toBe(SnapshotStatus.Unreachable);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await client.refresh();

        expect(client.getState().status).toBe(SnapshotStatus.Ready);
    });

    it('waits as long as it takes for a book that is already on its way', async () => {
        const body = new TransformStream<Uint8Array, Uint8Array>();
        fetchMock.mockResolvedValueOnce(new Response(body.readable));

        client.start();
        await vi.advanceTimersByTimeAsync(LONGEST_SILENCE * 10);
        expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);
        const writer = body.writable.getWriter();
        void writer.write(
            new TextEncoder().encode(JSON.stringify(sampleSnapshot())),
        );
        void writer.close();
        await vi.waitFor(() => {
            expect(client.getState().status).toBe(SnapshotStatus.Ready);
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('never overlaps requests', async () => {
        const pending = Promise.withResolvers<Response>();
        fetchMock.mockImplementationOnce(() => pending.promise);

        client.start();
        await vi.advanceTimersByTimeAsync(LONGEST_SILENCE - 1);
        await client.refresh();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        pending.resolve(json(sampleSnapshot(), '"v1"'));
        await vi.advanceTimersByTimeAsync(0);
        expect(client.getState().status).toBe(SnapshotStatus.Ready);
    });

    it('aborts the request in flight and stops polling on stop', async () => {
        fetchMock.mockImplementation(silent);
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

    describe('the order of the book', () => {
        const FIRST = 'a'.repeat(64);
        const SECOND = 'b'.repeat(64);
        const THIRD = 'c'.repeat(64);
        const server = { shown: FIRST, stored: FIRST };

        beforeEach(async () => {
            server.shown = FIRST;
            server.stored = FIRST;
            fetchMock.mockImplementation(() =>
                Promise.resolve(orderAnswer(server)),
            );
            client.start();
            await vi.advanceTimersByTimeAsync(0);
        });

        const save = async (sha: string) => {
            server.stored = sha;
            await client.orderSaved(sha);
        };
        const show = async (sha: string) => {
            server.shown = sha;
            await vi.advanceTimersByTimeAsync(INTERVAL);
        };

        it('can be changed while the page shows what is stored', () => {
            expect(orderToEdit(client.getState())).toBe(FIRST);
        });

        it('waits after a change until the page shows it', async () => {
            await save(SECOND);
            expect(orderToEdit(client.getState())).toBeNull();
            await vi.advanceTimersByTimeAsync(INTERVAL * 3);
            expect(orderToEdit(client.getState())).toBeNull();

            await show(SECOND);
            expect(orderToEdit(client.getState())).toBe(SECOND);
        });

        it('works again when the earlier order comes back before the page showed the change', async () => {
            await save(SECOND);

            server.stored = FIRST;
            await vi.advanceTimersByTimeAsync(INTERVAL);

            expect(orderToEdit(client.getState())).toBe(FIRST);
        });

        it('works again when the earlier order comes back after the page showed the change', async () => {
            await save(SECOND);
            await show(SECOND);
            server.stored = FIRST;
            await vi.advanceTimersByTimeAsync(INTERVAL);
            expect(orderToEdit(client.getState())).toBeNull();

            await show(FIRST);
            expect(orderToEdit(client.getState())).toBe(FIRST);
        });

        it('waits for a change that somebody else made', async () => {
            server.stored = THIRD;
            await vi.advanceTimersByTimeAsync(INTERVAL);
            expect(orderToEdit(client.getState())).toBeNull();

            await show(THIRD);
            expect(orderToEdit(client.getState())).toBe(THIRD);
        });

        it('never takes an undone step for the book, however late it arrives', async () => {
            await save(SECOND);
            await save(FIRST);
            expect(orderToEdit(client.getState())).toBe(FIRST);
            await save(THIRD);

            await show(SECOND);
            expect(orderToEdit(client.getState())).toBeNull();
            await show(FIRST);
            expect(orderToEdit(client.getState())).toBeNull();

            await show(THIRD);
            expect(orderToEdit(client.getState())).toBe(THIRD);
        });

        it('drops an answer that was on its way before the change was stored', async () => {
            const late = Promise.withResolvers<Response>();
            fetchMock.mockReturnValueOnce(late.promise);
            await vi.advanceTimersByTimeAsync(INTERVAL);

            await save(SECOND);
            late.resolve(orderAnswer({ shown: FIRST, stored: FIRST }));
            await vi.advanceTimersByTimeAsync(0);

            expect(orderToEdit(client.getState())).toBeNull();
        });

        it('cannot be changed when the order itself is gone', async () => {
            server.stored = '';
            await vi.advanceTimersByTimeAsync(INTERVAL);

            expect(client.getState().storedOrder).toBeNull();
            expect(orderToEdit(client.getState())).toBeNull();
        });
    });
});
