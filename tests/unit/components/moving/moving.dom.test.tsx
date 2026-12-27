import type { ReactNode } from 'react';

import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import type * as NavigationModule from '~/lib/i18n/navigation';

import { MovingProvider } from '~/components/moving/MovingProvider';
import { Locale } from '~/lib/i18n/Locale';
import { useMove } from '~/lib/i18n/moving';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('next/navigation', () => ({
    usePathname: () => '/',
    useRouter: () => router,
}));
vi.mock('next/link', () => ({
    default: ({
        children,
        href,
        onNavigate,
    }: Readonly<{
        children: ReactNode;
        href: string;
        onNavigate: (event: { preventDefault: () => void }) => void;
    }>) => (
        <a
            href={href}
            onClick={(event) => {
                event.preventDefault();
                onNavigate({ preventDefault: vi.fn() });
            }}
        >
            {children}
        </a>
    ),
}));

const { Link } = await vi.importActual<typeof NavigationModule>(
    '~/lib/i18n/navigation',
);

describe('going to another page', () => {
    let view: Mounted | undefined;
    const page: { arrive: () => void } = { arrive: vi.fn() };

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        router.push.mockReset();
        router.replace.mockReset();
        vi.useRealTimers();
    });

    function Leave() {
        const move = useMove();
        return (
            <button
                onClick={() => {
                    const arrival = Promise.withResolvers<undefined>();
                    page.arrive = () => {
                        arrival.resolve(undefined);
                    };
                    move(() => arrival.promise);
                }}
                type="button"
            >
                leave
            </button>
        );
    }

    it('marks the page that is left and tells only a long wait', async () => {
        view = mount(
            <MovingProvider>
                <Leave />
            </MovingProvider>,
        );
        const { dataset } = document.documentElement;
        const said = view.container.querySelector('[role="status"]');
        expect(dataset.leaving).toBeUndefined();

        click(view.container.querySelector('button'));
        expect(dataset.leaving).toBe('');
        act(() => {
            vi.advanceTimersByTime(699);
        });
        expect(textOf(said)).toBe('');
        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(textOf(said)).toBe('The page is opening');

        await act(async () => {
            page.arrive();
            await Promise.resolve();
        });
        expect(dataset.leaving).toBeUndefined();
        expect(textOf(said)).toBe('');
    });

    it.each([
        [{}, 'push', {}],
        [{ scroll: false }, 'push', { scroll: false }],
        [{ replace: true }, 'replace', {}],
    ] as const)('follows a link with %o', (props, way, options) => {
        view = mount(
            <Link href="/contact" {...props}>
                contact
            </Link>,
            Locale.English,
        );

        click(view.container.querySelector('a'));

        expect(router[way]).toHaveBeenCalledExactlyOnceWith(
            '/en/contact',
            options,
        );
    });

    it('leaves a link alone that goes its own way', () => {
        view = mount(
            <Link
                href="/dashboard#chapters"
                onNavigate={(event) => {
                    event.preventDefault();
                }}
            >
                chapters
            </Link>,
        );

        click(view.container.querySelector('a'));

        expect(router.push).not.toHaveBeenCalled();
    });
});
