import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted } from '~tests/unit/components/dom';

import { type LeaveGuard, useLeaveGuard } from '~/hooks/useLeaveGuard';

const push = vi.fn();
const localizedPush = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push }),
}));

vi.mock('~/lib/i18n/navigation', () => ({
    useRouter: () => ({ push: localizedPush }),
}));

const LINKS = [
    { href: '/edit?file=content%2Fbook%2Fb.md', name: 'Other file' },
    { href: '/edit?file=content%2Fbook%2Fa.md', name: 'This file' },
    { href: '/book', name: 'Book' },
    { href: '/en/book', name: 'English book' },
];
const latest: { guard?: LeaveGuard } = {};

function Harness({ isDirty }: Readonly<{ isDirty: boolean }>) {
    const guard = useLeaveGuard(isDirty);
    latest.guard = guard;
    return (
        <nav>
            {LINKS.map(({ href, name }) => (
                <a href={href} key={href}>
                    {name}
                </a>
            ))}
        </nav>
    );
}

function link(view: Mounted, name: string): HTMLAnchorElement | null {
    return (
        [...view.container.querySelectorAll('a')].find(
            (anchor) => anchor.textContent === name,
        ) ?? null
    );
}

describe('useLeaveGuard', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        globalThis.history.replaceState(
            null,
            '',
            '/edit?file=content%2Fbook%2Fa.md',
        );
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        latest.guard = undefined;
        push.mockReset();
        localizedPush.mockReset();
    });

    it('asks before opening another file in the editor', () => {
        view = mount(<Harness isDirty />);

        click(link(view, 'Other file'));

        expect(latest.guard?.pendingHref).toBe(
            '/edit?file=content%2Fbook%2Fb.md',
        );
    });

    it('follows the link once leaving is confirmed', () => {
        view = mount(<Harness isDirty />);
        click(link(view, 'Book'));

        act(() => {
            latest.guard?.confirm();
        });

        expect(push).toHaveBeenCalledWith('/book');
        expect(latest.guard?.pendingHref).toBeNull();
    });

    it('keeps the language of the link as it is, without adding it twice', () => {
        view = mount(<Harness isDirty />);
        click(link(view, 'English book'));

        act(() => {
            latest.guard?.confirm();
        });

        expect(push).toHaveBeenCalledWith('/en/book');
        expect(localizedPush).not.toHaveBeenCalled();
    });

    it('lets a link to the same place through', () => {
        view = mount(<Harness isDirty />);

        click(link(view, 'This file'));

        expect(latest.guard?.pendingHref).toBeNull();
    });

    it('stays out of the way when nothing is unsaved', () => {
        view = mount(<Harness isDirty={false} />);

        click(link(view, 'Other file'));

        expect(latest.guard?.pendingHref).toBeNull();
    });
});
