import { act, Activity } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import { mount, type Mounted, settle, type } from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { SearcherProvider } from '~/components/search/SearcherProvider';
import { SearchView } from '~/components/search/SearchView';
import { rememberedPlace, rememberPlace } from '~/lib/history/historyEntry';
import { KeptPlace } from '~/lib/scroll/keptPlace';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const PAST_DEBOUNCE_MS = 200;

async function visit(address: string): Promise<void> {
    act(() => {
        globalThis.history.replaceState(null, '', address);
    });
    await settle(PAST_DEBOUNCE_MS);
}

describe('SearchView and the browser history', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        goTo('');
    });

    it('fills the field again after going back to a search', async () => {
        globalThis.history.replaceState(null, '', '/en/search');
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <SearcherProvider>
                    <SearchView />
                </SearcherProvider>
            </WithSnapshot>,
        );
        const input = view.container.querySelector<HTMLInputElement>('input');

        type(input, 'soil');
        await settle(PAST_DEBOUNCE_MS);
        const searched = `${globalThis.location.pathname}${globalThis.location.search}`;
        expect(searched).toBe('/en/search?q=soil');

        await visit('/en/search');
        expect(input?.value).toBe('');

        await visit(searched);
        expect(input?.value).toBe('soil');
        expect(globalThis.location.search).toBe('?q=soil');

        await visit('/en/search');
        expect(input?.value).toBe('');
    });

    it('follows the address and never writes the search it was left with', async () => {
        globalThis.history.replaceState(null, '', '/en/search?q=soil');
        const client = await seededSnapshotClient(sampleSnapshot());
        const page = (mode: 'hidden' | 'visible') => (
            <Activity mode={mode}>
                <WithSnapshot client={client}>
                    <SearcherProvider>
                        <SearchView />
                    </SearcherProvider>
                </WithSnapshot>
            </Activity>
        );
        view = mount(page('visible'));
        await settle(PAST_DEBOUNCE_MS);

        view.rerender(page('hidden'));
        await visit('/en/book?page=12&q=soil');
        await visit('/en/search?q=water');
        const place = { count: 1, key: 'b1', offset: 4 };
        rememberPlace(KeptPlace.BookSearch, place);
        const replace = vi.spyOn(globalThis.history, 'replaceState');
        view.rerender(page('visible'));
        await settle(PAST_DEBOUNCE_MS);

        expect(
            view.container.querySelector<HTMLInputElement>('input')?.value,
        ).toBe('water');
        expect(globalThis.location.search).toBe('?q=water');
        expect(replace).not.toHaveBeenCalled();
        expect(rememberedPlace(KeptPlace.BookSearch)).toEqual(place);
    });
});
