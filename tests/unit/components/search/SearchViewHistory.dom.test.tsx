import { act } from 'react';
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
});
