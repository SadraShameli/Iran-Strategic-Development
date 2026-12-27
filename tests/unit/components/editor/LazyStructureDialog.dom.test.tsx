import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';

import { fakeBookServer } from './fakeBookServer';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('~/components/editor/StructureDialog', () => {
    throw new Error('replaced by a newer version of the site');
});

describe('a window that is waited for and cannot be fetched', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    async function openWindow(): Promise<HTMLButtonElement | null> {
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={fakeBookServer().api}>
                    <StructureDialogsProvider>
                        <AddEntryButton />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        const opener = view.container.querySelector('button');
        act(() => {
            opener?.focus();
        });
        click(opener);
        expect(textOf(document.querySelector('[aria-busy="true"]'))).toContain(
            'Loading',
        );
        await act(() => structureDialog.load());
        await settle();
        return opener;
    }

    it('says so, and a reload brings the newer version', async () => {
        const reload = vi.fn();
        await openWindow();
        const dialog = document.querySelector('[role="dialog"]');
        expect(textOf(dialog)).toContain('could not be loaded');
        vi.stubGlobal('location', { reload });

        click(
            [...(dialog?.querySelectorAll('button') ?? [])].find(
                (button) => textOf(button) === 'Try again',
            ) ?? null,
        );
        await settle(10);

        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('gives the focus back when it closes', async () => {
        const opener = await openWindow();

        press(document.querySelector('[role="dialog"]'), 'Escape');
        await settle();

        expect(document.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(opener);
    });
});
