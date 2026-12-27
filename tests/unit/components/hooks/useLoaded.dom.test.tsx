import { Activity } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { LoadState, useLoaded } from '~/hooks/useLoaded';

const load = vi.fn<() => Promise<null | string>>();

function Shown({ isOpen }: Readonly<{ isOpen: boolean }>) {
    const loaded = useLoaded(isOpen ? load : null);
    return loaded.state === LoadState.Ready ? loaded.value : loaded.state;
}

function page(isOpen: boolean, mode: 'hidden' | 'visible' = 'visible') {
    return (
        <Activity mode={mode}>
            <Shown isOpen={isOpen} />
        </Activity>
    );
}

describe('useLoaded', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        load.mockReset();
    });

    async function show(element: ReturnType<typeof page>): Promise<string> {
        if (view) view.rerender(element);
        else view = mount(element);
        await settle();
        return textOf(view?.container);
    }

    it('asks again when a window is opened again', async () => {
        load.mockResolvedValueOnce('first').mockResolvedValueOnce('second');

        await expect(show(page(true))).resolves.toBe('first');
        await expect(show(page(false))).resolves.toBe('first');
        await expect(show(page(true))).resolves.toBe('second');
    });

    it('keeps its answer on a page that is only left and shown again', async () => {
        load.mockResolvedValue('first');
        await show(page(true));

        await show(page(true, 'hidden'));
        await expect(show(page(true))).resolves.toBe('first');

        expect(load).toHaveBeenCalledTimes(1);
    });

    it('asks again after a failure or an answer that never came', async () => {
        load.mockRejectedValueOnce(new TypeError('offline'));
        load.mockResolvedValue('second');
        await expect(show(page(true))).resolves.toBe(LoadState.Failed);

        await show(page(true, 'hidden'));

        await expect(show(page(true))).resolves.toBe('second');
    });
});
