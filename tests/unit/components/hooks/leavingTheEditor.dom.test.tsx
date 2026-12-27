import Link from 'next/link';
import { act } from 'react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
} from '~tests/unit/components/dom';

import { AccountMenu } from '~/components/access/AccountMenu';
import { type LeaveGuard, useLeaveGuard } from '~/hooks/useLeaveGuard';
import { RequestError } from '~/lib/request/requestFailure';

const auth = vi.hoisted(() => ({ endSession: vi.fn() }));

vi.mock('~/lib/access/loginRequests', () => auth);
vi.mock('next/navigation', () => ({
    usePathname: () => '/edit',
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next-themes', () => ({
    useTheme: () => ({ setTheme: vi.fn(), theme: 'system' }),
}));

const HERE = '/edit?file=content%2Fbook%2Fherbs.md';
const latest: { guard?: LeaveGuard } = {};
const assign = vi.fn();

async function confirm(): Promise<void> {
    act(() => {
        latest.guard?.confirm();
    });
    await settle();
}

function Editor({ isDirty }: Readonly<{ isDirty: boolean }>) {
    latest.guard = useLeaveGuard(isDirty);
    return (
        <>
            <Link href={`${HERE}&line=9`}>line 9</Link>
            <AccountMenu
                account={{
                    member: {
                        email: 'mina@example.org',
                        id: 'mina',
                        name: 'Mina',
                    },
                }}
            >
                <button type="button">menu</button>
            </AccountMenu>
        </>
    );
}

function isHeldBackByBrowser(): boolean {
    const event = new Event('beforeunload', { cancelable: true });
    globalThis.dispatchEvent(event);
    return event.defaultPrevented;
}

describe('leaving the editor', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        globalThis.history.replaceState(null, '', HERE);
        auth.endSession.mockResolvedValue(undefined);
        vi.spyOn(globalThis.location, 'assign').mockImplementation(assign);
        vi.spyOn(toast, 'error');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        document.documentElement.hidden = false;
        delete latest.guard;
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    async function logOut(isDirty: boolean): Promise<void> {
        view = mount(<Editor isDirty={isDirty} />);
        press(view.container.querySelector('button'), 'Enter');
        await settle();
        click(roleNamed('menuitem', 'Log out'));
        await settle();
    }

    it('lets a link to another line of the same file through', () => {
        view = mount(<Editor isDirty />);

        click(view.container.querySelector('a'));

        expect(latest.guard?.isAsking).toBe(false);
    });

    it('logs out at once when everything is saved', async () => {
        await logOut(false);

        expect(auth.endSession).toHaveBeenCalledTimes(1);
        expect(assign).toHaveBeenCalledWith('/');
    });

    it('stays logged in while the question is open and after staying', async () => {
        await logOut(true);
        expect(latest.guard?.isAsking).toBe(true);

        act(() => {
            latest.guard?.cancel();
        });

        expect(latest.guard?.isAsking).toBe(false);
        expect(auth.endSession).not.toHaveBeenCalled();
        expect(isHeldBackByBrowser()).toBe(true);
    });

    it('asks once, not again in the browser, when the author leaves', async () => {
        await logOut(true);

        await confirm();

        expect(assign).toHaveBeenCalledWith('/');
        expect(isHeldBackByBrowser()).toBe(false);
    });

    it('loads the page again when somebody else is logged in now', async () => {
        const reload = vi
            .spyOn(globalThis.location, 'reload')
            .mockReturnValue();
        auth.endSession.mockRejectedValue(RequestError.answered(401));
        await logOut(false);

        expect(reload).toHaveBeenCalledOnce();
        expect(assign).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
    });

    it.each([
        [
            'answers with an error',
            () => Promise.reject(RequestError.answered(500)),
        ],
        ['cannot be reached', () => Promise.reject(new TypeError('offline'))],
    ])('stays and says so when the server %s', async (_, answer) => {
        auth.endSession.mockImplementation(answer);
        await logOut(true);

        await confirm();

        expect(assign).not.toHaveBeenCalled();
        expect(toast.error).toHaveBeenCalledWith(
            expect.stringContaining('still logged in'),
            { duration: Infinity },
        );
        expect(isHeldBackByBrowser()).toBe(true);
    });
});
