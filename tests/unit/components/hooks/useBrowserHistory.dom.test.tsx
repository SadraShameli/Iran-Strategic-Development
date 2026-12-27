import { act, useInsertionEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted } from '~tests/unit/components/dom';

import { useBrowserHistory } from '~/hooks/useBrowserHistory';

class FakeNavigation extends EventTarget {
    canGoBack = false;
    canGoForward = false;

    async move(canGoBack: boolean, canGoForward: boolean): Promise<void> {
        await act(async () => {
            this.write(canGoBack, canGoForward);
            await Promise.resolve();
        });
    }

    write(canGoBack: boolean, canGoForward: boolean): void {
        this.canGoBack = canGoBack;
        this.canGoForward = canGoForward;
        this.dispatchEvent(new Event('currententrychange'));
    }
}

function AddressWriter({ navigation }: { navigation: FakeNavigation }) {
    useInsertionEffect(() => {
        navigation.write(true, false);
    }, [navigation]);
    return null;
}

function button(view: Mounted, name: string): HTMLButtonElement {
    const found = [...view.container.querySelectorAll('button')].find(
        (candidate) => candidate.textContent === name,
    );
    if (!found) throw new Error(`no ${name} button`);
    return found;
}

function Buttons() {
    const { back, canGoBack, canGoForward, forward } = useBrowserHistory();
    return (
        <>
            <button disabled={!canGoBack} onClick={back} type="button">
                Back
            </button>
            <button disabled={!canGoForward} onClick={forward} type="button">
                Forward
            </button>
        </>
    );
}

describe('useBrowserHistory', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('follows what the browser history allows', async () => {
        const navigation = new FakeNavigation();
        vi.stubGlobal('navigation', navigation);
        const mounted = mount(<Buttons />);
        view = mounted;

        expect(button(mounted, 'Back').disabled).toBe(true);
        await navigation.move(true, false);
        expect(button(mounted, 'Back').disabled).toBe(false);
        expect(button(mounted, 'Forward').disabled).toBe(true);
    });

    it('waits while the router is still writing the address', async () => {
        const problems = vi.spyOn(console, 'error').mockReturnValue(undefined);
        const navigation = new FakeNavigation();
        vi.stubGlobal('navigation', navigation);
        const mounted = mount(<Buttons />);
        view = mounted;

        await act(async () => {
            mounted.rerender(
                <>
                    <Buttons />
                    <AddressWriter navigation={navigation} />
                </>,
            );
            await Promise.resolve();
        });

        expect(problems).not.toHaveBeenCalled();
        expect(button(mounted, 'Back').disabled).toBe(false);
    });

    it('goes back and forward through the browser history', async () => {
        const back = vi
            .spyOn(globalThis.history, 'back')
            .mockReturnValue(undefined);
        const forward = vi
            .spyOn(globalThis.history, 'forward')
            .mockReturnValue(undefined);
        const navigation = new FakeNavigation();
        vi.stubGlobal('navigation', navigation);
        const mounted = mount(<Buttons />);
        view = mounted;
        await navigation.move(true, true);

        click(button(mounted, 'Back'));
        click(button(mounted, 'Forward'));

        expect(back).toHaveBeenCalledTimes(1);
        expect(forward).toHaveBeenCalledTimes(1);
    });
});
