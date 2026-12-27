import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { LoadState } from '~/hooks/useLoaded';
import {
    type ResearchSearchState,
    useResearchSearch,
} from '~/hooks/useResearchSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';

const SETTLE_MS = 250;

async function wait(): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });
}

describe('useResearchSearch', () => {
    let view: Mounted | undefined;
    let states: ResearchSearchState[] = [];
    let requests: { readonly signal: AbortSignal; readonly url: string }[] = [];

    function Probe({ query }: Readonly<{ query: string }>) {
        states.push(useResearchSearch(query, MatchMode.Substring));
        return null;
    }

    beforeEach(() => {
        vi.useFakeTimers();
        states = [];
        requests = [];
        vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
            const { signal } = init;
            if (signal) requests.push({ signal, url });
            return new Promise<Response>((_resolve, reject) => {
                signal?.addEventListener('abort', () => {
                    reject(new DOMException('Aborted', 'AbortError'));
                });
            });
        });
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('waits until typing pauses and cancels a search that is no longer wanted', async () => {
        view = mount(<Probe query="" />);
        view.rerender(<Probe query="آ" />);
        view.rerender(<Probe query="آم" />);
        view.rerender(<Probe query="باغچه" />);

        expect(requests).toEqual([]);
        expect(states.at(-1)?.isPending).toBe(true);

        await wait();

        expect(
            requests.map((request) =>
                new URL(request.url, 'http://localhost').searchParams.get('q'),
            ),
        ).toEqual(['باغچه']);

        view.rerender(<Probe query="باغچه‌ای" />);
        await wait();

        expect(requests).toHaveLength(2);
        expect(requests[0]?.signal.aborted).toBe(true);
        expect(requests[1]?.signal.aborted).toBe(false);
        expect(states.at(-1)?.state).toBe(LoadState.Loading);
    });

    it('asks for nothing while the box is empty', async () => {
        view = mount(<Probe query="   " />);
        await wait();

        expect(requests).toEqual([]);
        expect(states.at(-1)?.isPending).toBe(false);
    });
});
