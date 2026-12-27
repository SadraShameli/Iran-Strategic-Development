import { act, Activity } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { goTo, push } from '~tests/stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    textOf,
    type,
} from '~tests/unit/components/dom';

import { documentView } from '~/components/research/documentView';
import { ResearchView } from '~/components/research/ResearchView';
import { rememberedPlace, rememberPlace } from '~/lib/history/historyEntry';
import { KeptPlace } from '~/lib/scroll/keptPlace';

import { sampleDocument, sampleIndex } from './researchSample';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const SEARCH_RESULT = { documents: [], isComplete: true, matchCount: 0 };
const WIDE = 1200;

function address(): string {
    return decodeURIComponent(globalThis.location.search);
}

function searchBox(): HTMLInputElement | null {
    return document.querySelector(
        'input[aria-label="Search the research archive"]',
    );
}

async function settle(ms: number): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

function tabNamed(name: string): Element | null {
    return (
        [...document.querySelectorAll('[role="tab"]')].find(
            (tab) => textOf(tab) === name,
        ) ?? null
    );
}

const back = () =>
    document
        .querySelector('section[aria-label="Document"] a')
        ?.getAttribute('href');

const links = () =>
    [
        ...document.querySelectorAll(
            'nav[aria-label="Previous and next document"] a',
        ),
    ].map((link) => textOf(link));

describe('ResearchView', () => {
    let view: Mounted | undefined;
    let width = WIDE;
    let indexStatus = 200;

    beforeAll(() => documentView.load());

    beforeEach(() => {
        vi.useFakeTimers();
        width = WIDE;
        indexStatus = 200;
        push.mockReset();
        Element.prototype.scrollIntoView = vi.fn();
        vi.spyOn(
            HTMLElement.prototype,
            'getBoundingClientRect',
        ).mockImplementation(() => new DOMRect(0, 0, width, 600));
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        goTo('');
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    async function open(search: string): Promise<void> {
        const index = sampleIndex();
        const finland = sampleDocument();
        vi.stubGlobal('fetch', async (url: string) => {
            if (url.startsWith('/api/research/index')) {
                return Response.json(index, { status: indexStatus });
            }
            return Response.json(
                url.startsWith('/api/research/document')
                    ? finland
                    : SEARCH_RESULT,
            );
        });
        goTo(search);
        view = mount(<ResearchView />);
        await settle(250);
    }

    it('writes the search to the address once typing pauses, keeping the open document and the list', async () => {
        await open('?doc=countries/finland&documents-sort=-words');
        type(searchBox(), 'باغچه');
        await settle(50);
        expect(address()).not.toContain('q=');

        await settle(250);
        expect(address()).toBe(
            '?doc=countries/finland&q=باغچه&documents-sort=-words',
        );

        click(document.querySelector('button[aria-label="Whole word"]'));
        await settle(250);
        expect(address()).toContain('&q=باغچه&mode=whole-word');
        expect(push).not.toHaveBeenCalled();
    });

    it('keeps the place in the text when the list beside it changes', async () => {
        await open('?doc=countries/finland');
        const place = { count: 1, key: 'line-11', offset: 4 };
        rememberPlace(KeptPlace.Reader, place);
        rememberPlace(KeptPlace.ResearchSearch, place);

        type(searchBox(), 'باغچه');
        await settle(250);

        expect(address()).toContain('q=باغچه');
        expect(rememberedPlace(KeptPlace.Reader)).toEqual(place);
        expect(rememberedPlace(KeptPlace.ResearchSearch)).toBeNull();
    });

    it('restores the search from the address on load and when going back', async () => {
        await open(`?q=${encodeURIComponent('باغبان')}&mode=exact`);

        expect(searchBox()?.value).toBe('باغبان');
        expect(
            document.querySelector<HTMLElement>('button[aria-label="Exact"]')
                ?.dataset.state,
        ).toBe('on');

        act(() => {
            goTo('');
        });
        await settle(250);

        expect(searchBox()?.value).toBe('');
        expect(tabNamed('Documents')?.getAttribute('aria-selected')).toBe(
            'true',
        );
    });

    it('comes back as it was left and follows the address it comes back to', async () => {
        await open(`?q=${encodeURIComponent('باغبان')}`);
        const page = (mode: 'hidden' | 'visible') => (
            <Activity mode={mode}>
                <ResearchView />
            </Activity>
        );
        view?.rerender(page('visible'));
        await settle(250);
        const asked = vi.spyOn(globalThis, 'fetch');

        view?.rerender(page('hidden'));
        await settle(250);
        view?.rerender(page('visible'));
        await settle(250);
        expect(asked).not.toHaveBeenCalled();
        expect(searchBox()?.value).toBe('باغبان');

        view?.rerender(page('hidden'));
        act(() => {
            goTo(`?q=${encodeURIComponent('باغچه')}`);
        });
        const place = { count: 1, key: 'line-11', offset: 4 };
        rememberPlace(KeptPlace.ResearchSearch, place);
        view?.rerender(page('visible'));
        await settle(250);

        expect(searchBox()?.value).toBe('باغچه');
        expect(address()).toBe('?q=باغچه');
        expect(rememberedPlace(KeptPlace.ResearchSearch)).toEqual(place);
    });

    it('shows one list on the page, and beside the text only when there is room', async () => {
        await open('?doc=countries/finland');
        const list = document.querySelector(
            'section[aria-label="Research archive"]',
        );
        expect(list?.classList.contains('hidden')).toBe(false);
        expect(
            document.querySelector('nav[aria-label="In this document"]'),
        ).not.toBeNull();
        view?.unmount();

        width = 700;
        await open('?doc=countries/finland');
        expect(
            document
                .querySelector('section[aria-label="Research archive"]')
                ?.classList.contains('hidden'),
        ).toBe(true);
        expect(
            document.querySelector('nav[aria-label="In this document"]'),
        ).toBeNull();
        expect(
            document.querySelector('button[aria-label="In this document"]'),
        ).not.toBeNull();
    });

    it('leads back to the list or the results the reader came from', async () => {
        await open('?doc=countries/finland&documents-page=2');
        expect(back()).toBe('/research?documents-page=2');
        view?.unmount();

        await open('?doc=countries/finland&line=9&q=x');
        expect(back()).toBe('/research?q=x');
    });

    it('offers the documents beside the open one, in the order of the list', async () => {
        await open('?doc=countries/finland');
        expect(links()).toEqual(['Next documentP16-RC02']);
        view?.unmount();

        await open('?doc=countries/finland&documents-sort=-words');
        expect(links()).toEqual(['Previous documentP16-RC02']);
    });

    it('says once that the archive is empty', async () => {
        indexStatus = 404;
        await open('');

        expect(textOf(document.body)).toBe(
            'There are no research documents yetAsk the administrator to add them.',
        );
    });
});
