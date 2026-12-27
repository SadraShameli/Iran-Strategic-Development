import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    controlledSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { BookView } from '~/components/book/BookView';
import { INITIAL_VIEWER_STATE } from '~/components/book/viewer/PdfViewerController';
import type { ViewerState, ViewerTarget } from '~/components/book/viewer/types';
import { ViewerStatus } from '~/components/book/viewer/types';

interface Hit {
    readonly page: number;
    readonly y: number;
}

const WORDS = 'باغ';
const OTHER_WORDS = 'رود';
const HITS: readonly Hit[] = [
    { page: 12, y: 100 },
    { page: 20, y: 200 },
    { page: 30, y: 300 },
];

const stage = vi.hoisted((): { address: URLSearchParams; viewer: unknown } => ({
    address: new URLSearchParams(),
    viewer: null,
}));

vi.mock('next/navigation', () => ({
    usePathname: () => '/book',
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => stage.address,
}));
vi.mock('~/components/book/ViewerToolbar', () => ({
    ViewerToolbar: () => null,
}));
vi.mock('~/components/book/viewer/pdfJsRuntime', () => ({
    pdfJsRuntime: { load: () => Promise.resolve() },
}));
vi.mock('~/hooks/usePdfViewer', async () => {
    const { useSyncExternalStore } = await import('react');
    return {
        usePdfViewer: () => {
            const viewer = stage.viewer as FakeViewer;
            return {
                controller: viewer,
                hostRef: vi.fn(),
                retry: vi.fn(),
                state: useSyncExternalStore(viewer.subscribe, viewer.getState),
            };
        },
    };
});

class FakeViewer {
    readonly #askListeners = new Set<(page: number) => void>();
    readonly #listeners = new Set<() => void>();
    marked: null | number = null;
    readonly shown: ViewerTarget[] = [];
    state: ViewerState = INITIAL_VIEWER_STATE;

    getState = () => this.state;
    location = () => ({ page: this.state.page });
    onAskAgain = (listener: (page: number) => void) => {
        this.#askListeners.add(listener);
        return () => {
            this.#askListeners.delete(listener);
        };
    };
    onJump = () => vi.fn();
    setWindows = vi.fn();
    subscribe = (listener: () => void) => {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    };

    askAgain(page: number): void {
        for (const listener of this.#askListeners) listener(page);
    }

    goTo(target: ViewerTarget): void {
        this.show(target);
    }

    load(source: string, target: ViewerTarget): Promise<void> {
        this.update({ page: target.page, source, status: ViewerStatus.Ready });
        return Promise.resolve();
    }

    mark(hit: null | { readonly page: number }): void {
        this.marked = hit?.page ?? null;
    }

    reloadKeepingPosition(source: string): Promise<void> {
        this.update({ source });
        return Promise.resolve();
    }

    show(target: ViewerTarget): void {
        this.shown.push(target);
        this.update({ page: target.page });
    }

    update(change: Partial<ViewerState>): void {
        this.state = { ...this.state, ...change };
        for (const listener of this.#listeners) listener();
    }
}

describe('BookView', () => {
    let view: Mounted | undefined;
    let viewer: FakeViewer;
    let answer: (url: URL) => Promise<Response> | Response;

    beforeEach(() => {
        globalThis.history.replaceState(null, '', '/book');
        viewer = new FakeViewer();
        stage.viewer = viewer;
        answer = highlighted;
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    async function open(address: string) {
        stage.address = new URLSearchParams(address);
        const snapshot = sampleSnapshot();
        const { client, publish } = await controlledSnapshotClient({
            ...snapshot,
            version: newVersion(),
        });
        const book = () => (
            <WithSnapshot client={client}>
                <BookView />
            </WithSnapshot>
        );
        vi.stubGlobal('fetch', (url: string) =>
            Promise.resolve(answer(new URL(url, 'http://localhost'))),
        );
        const mounted = mount(book());
        view = mounted;
        await settle();
        return {
            follow: async (next: string) => {
                stage.address = new URLSearchParams(next);
                mounted.rerender(book());
                await settle();
            },
            rebuild: async () => {
                await publish({ ...snapshot, version: newVersion() });
                await settle();
            },
        };
    }

    function counter(): string {
        return textOf(view?.container.querySelector('[aria-live="polite"]'));
    }

    function next(): void {
        click(
            view?.container.querySelector('button[aria-label="Next match"]') ??
                null,
        );
    }

    it('counts from the match on the page a search result opened', async () => {
        await open(`q=${WORDS}&page=20`);

        expect(counter()).toBe('2 of 3');
        expect(viewer.marked).toBe(20);
        expect(viewer.shown.at(-1)).toEqual({ page: 20, top: 128 });
    });

    it('moves the counter and the mark to another result for the same words', async () => {
        const book = await open(`q=${WORDS}&page=12`);
        expect(counter()).toBe('1 of 3');

        await book.follow(`q=${WORDS}&page=30`);

        expect(counter()).toBe('3 of 3');
        expect(viewer.marked).toBe(30);
        expect(viewer.shown.at(-1)).toEqual({ page: 30, top: 228 });
        next();
        expect(counter()).toBe('1 of 3');
    });

    it('moves them also when the reader already scrolled to that page', async () => {
        await open(`q=${WORDS}&page=12`);
        act(() => {
            viewer.update({ page: 30 });
        });
        expect(counter()).toBe('1 of 3');

        act(() => {
            viewer.askAgain(30);
        });

        expect(counter()).toBe('3 of 3');
        expect(viewer.marked).toBe(30);
        expect(viewer.shown.at(-1)).toEqual({ page: 30, top: 228 });
    });

    it('stays with the reader when a new build brings new matches', async () => {
        const book = await open(`q=${WORDS}&page=12`);
        await book.follow(`q=${WORDS}&page=30`);
        act(() => {
            viewer.update({ page: 25 });
        });
        viewer.shown.length = 0;

        await book.rebuild();

        expect(viewer.shown).toEqual([]);
        expect(viewer.state.page).toBe(25);
    });

    it('starts again when both the words and the page change', async () => {
        const book = await open(`q=${WORDS}&page=30`);

        await book.follow(`q=${OTHER_WORDS}&page=20`);
        expect(counter()).toBe('2 of 3');
        expect(viewer.marked).toBe(20);

        await book.follow(`q=${WORDS}&page=12`);
        expect(counter()).toBe('1 of 3');
        expect(viewer.marked).toBe(12);
    });

    it('jumps to the last asked result when the matches come later', async () => {
        const gate = Promise.withResolvers<undefined>();
        answer = async (url) => {
            await gate.promise;
            return highlighted(url);
        };
        const book = await open(`q=${WORDS}&page=12`);
        await book.follow(`q=${WORDS}&page=30`);
        await act(async () => {
            gate.resolve(undefined);
            await gate.promise;
        });
        await settle();

        expect(counter()).toBe('3 of 3');
        expect(viewer.marked).toBe(30);
    });

    it('does not jump back when a later build can mark what this one could not', async () => {
        answer = () => new Response(null, { status: 503 });
        const book = await open(`q=${WORDS}&page=12`);
        act(() => {
            viewer.update({ page: 25 });
        });
        viewer.shown.length = 0;
        answer = highlighted;

        await book.rebuild();

        expect(counter()).toBe('3 matches');
        expect(viewer.shown).toEqual([]);
    });

    it('never counts past the matches of a new build', async () => {
        const book = await open(`q=${WORDS}&page=30`);
        expect(counter()).toBe('3 of 3');
        answer = (url) => highlighted(url, HITS.slice(0, 2));

        await book.rebuild();

        expect(counter()).toBe('2 matches');
        expect(viewer.marked).toBeNull();
    });
});

function highlighted(url: URL, hits = HITS): Response {
    const key = `${url.searchParams.get('version') ?? ''}${url.searchParams.get('q') ?? ''}`;
    const pdf = Array.from(key, (letter) =>
        (letter.codePointAt(0) ?? 0).toString(16).at(-1),
    )
        .join('')
        .slice(-40);
    return Response.json({ hits, pdf });
}

function newVersion(): string {
    return crypto.randomUUID().replaceAll('-', '').repeat(2);
}
