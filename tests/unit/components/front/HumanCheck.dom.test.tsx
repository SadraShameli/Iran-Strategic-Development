import { act, Activity, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { HumanCheck } from '~/components/front/HumanCheck';
import { Locale } from '~/lib/i18n/Locale';

vi.mock('next/script', () => ({
    default: function Script({ onReady }: { onReady: () => void }) {
        useEffect(onReady, [onReady]);
        return null;
    },
}));
vi.mock('next-themes', () => ({
    useTheme: () => ({ resolvedTheme: 'dark' }),
}));

const turnstile = {
    remove: vi.fn(),
    render: vi.fn(() => 'widget-1'),
};

let view: Mounted | undefined;

async function show(key: null | string) {
    const siteKey = Promise.resolve(key);
    const check = (mode: 'hidden' | 'visible') => (
        <Activity mode={mode}>
            <HumanCheck form="login" siteKey={siteKey} />
        </Activity>
    );
    await act(async () => {
        view = mount(check('visible'), Locale.Persian);
        await siteKey;
    });
    return async (mode: 'hidden' | 'visible') => {
        await act(async () => {
            view?.rerender(check(mode));
            await siteKey;
        });
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('turnstile', turnstile);
});

afterEach(() => {
    view?.unmount();
    view = undefined;
    vi.unstubAllGlobals();
});

describe('HumanCheck', () => {
    it('draws the check of its form in the language and colors of the page', async () => {
        await show('site-key');

        expect(turnstile.render).toHaveBeenLastCalledWith(
            expect.any(HTMLElement),
            expect.objectContaining({
                action: 'login',
                language: 'fa',
                sitekey: 'site-key',
                theme: 'dark',
            }),
        );
    });

    it('takes the check away with a page that is left and draws it again on return', async () => {
        const turn = await show('site-key');
        const drawn = turnstile.render.mock.calls.length;

        await turn('hidden');
        expect(turnstile.remove).toHaveBeenLastCalledWith('widget-1');
        await turn('visible');

        expect(turnstile.render.mock.calls.length).toBeGreaterThan(drawn);
    });

    it('draws nothing without a key', async () => {
        await show(null);

        expect(turnstile.render).not.toHaveBeenCalled();
    });
});
