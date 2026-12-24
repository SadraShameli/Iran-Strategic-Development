import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ResearchView } from '~/components/research/ResearchView';

import { click, mount, type Mounted, type } from '../dom';
import { sampleIndex } from './researchSample';

const navigation = vi.hoisted(() => ({
    params: new URLSearchParams(),
    push: vi.fn(),
    replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
    useSearchParams: () => navigation.params,
}));

const SEARCH_RESULT = {
    documents: [],
    elapsedMs: 1,
    isComplete: true,
    matchCount: 0,
};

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

describe('ResearchView', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        vi.useFakeTimers();
        navigation.params = new URLSearchParams();
        navigation.push.mockReset();
        navigation.replace.mockReset();
        const index = sampleIndex();
        vi.stubGlobal('fetch', async (url: string) =>
            Response.json(
                url.startsWith('/api/research/index') ? index : SEARCH_RESULT,
            ),
        );
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('writes the search to the address once typing pauses, keeping the open document', async () => {
        navigation.params = new URLSearchParams('doc=countries/finland');
        view = mount(<ResearchView />);
        click(document.querySelector('button[role="tab"][id$="search"]'));

        type(searchBox(), 'باغچه');
        await settle(50);
        expect(navigation.replace).not.toHaveBeenCalled();

        await settle(250);

        expect(navigation.replace).toHaveBeenLastCalledWith(
            `/research?doc=countries/finland&q=${encodeURIComponent('باغچه')}`,
            { scroll: false },
        );

        click(document.querySelector('button[aria-label="Whole word"]'));
        await settle(250);

        expect(navigation.replace).toHaveBeenLastCalledWith(
            `/research?doc=countries/finland&q=${encodeURIComponent('باغچه')}&mode=whole-word`,
            { scroll: false },
        );
        expect(navigation.push).not.toHaveBeenCalled();
    });

    it('restores the search from the address on load and when going back', async () => {
        navigation.params = new URLSearchParams(
            `q=${encodeURIComponent('باغبان')}&mode=exact`,
        );
        view = mount(<ResearchView />);
        await settle(250);

        expect(searchBox()?.value).toBe('باغبان');
        expect(
            document.querySelector<HTMLElement>('button[aria-label="Exact"]')
                ?.dataset.state,
        ).toBe('on');
        expect(navigation.replace).not.toHaveBeenCalled();

        navigation.params = new URLSearchParams(
            `q=${encodeURIComponent('گلخانه')}`,
        );
        view.rerender(<ResearchView />);
        await settle(250);

        expect(searchBox()?.value).toBe('گلخانه');
        expect(navigation.replace).not.toHaveBeenCalled();
    });

    it('lists every document while none is open, and keeps that list when searching', async () => {
        navigation.params = new URLSearchParams('documents-sort=-words');
        view = mount(<ResearchView />);
        await settle(50);
        const rows = [
            ...document.querySelectorAll<HTMLElement>('tbody tr[data-row]'),
        ];
        const words = rows.map((row) =>
            Number(
                row
                    .querySelector('td:last-child')
                    ?.textContent.replaceAll(',', ''),
            ),
        );

        expect(rows.length).toBeGreaterThan(1);
        expect(words).toEqual(words.toSorted((a, b) => b - a));
        expect(rows[0]?.querySelector('a')?.getAttribute('href')).toBe(
            `/research?doc=${rows[0]?.dataset.row ?? ''}`,
        );

        click(document.querySelector('button[role="tab"][id$="search"]'));
        type(searchBox(), 'x');
        await settle(300);

        expect(navigation.replace).toHaveBeenLastCalledWith(
            '/research?q=x&documents-sort=-words',
            { scroll: false },
        );
    });

    it('gives the pane to the reader once a document is open', async () => {
        navigation.params = new URLSearchParams('doc=countries/finland');
        view = mount(<ResearchView />);
        await settle(50);

        expect(document.querySelector('[data-slot="data-table"]')).toBeNull();
    });
});
