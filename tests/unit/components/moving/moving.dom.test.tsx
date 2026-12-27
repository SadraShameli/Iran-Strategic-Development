import type { ReactNode } from 'react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { OpeningBook } from '~/components/book/OpeningBook';
import {
    OpeningEditor,
    OpeningPicker,
} from '~/components/editor/OpeningEditor';
import { OpeningShape } from '~/components/moving/LongWait';
import { MovingProvider } from '~/components/moving/MovingProvider';
import { OpeningOverview } from '~/components/overview/OpeningOverview';
import { OpeningSearch } from '~/components/search/OpeningSearch';
import { Locale } from '~/lib/i18n/Locale';
import { useMove } from '~/lib/i18n/moving';
import type * as NavigationModule from '~/lib/i18n/navigation';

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
        ['the book', <OpeningBook key="book" />],
        ['the overview', <OpeningOverview key="overview" />],
        ['the search', <OpeningSearch key="search" />],
        ['a text', <OpeningEditor key="text" />],
        ['the list of texts', <OpeningPicker key="picker" />],
    ])('tells a long wait behind the shape of %s', (_, shape) => {
        view = mount(<MovingProvider>{shape}</MovingProvider>);
        const said = view.container.querySelectorAll('[role="status"]');
        expect(said).toHaveLength(1);
        expect(said[0]?.closest('[aria-busy="true"]')).toBeNull();
        expect(
            view.container.querySelector('[aria-busy="true"]'),
        ).not.toBeNull();

        act(() => {
            vi.advanceTimersByTime(699);
        });
        expect(textOf(said[0])).toBe('');
        act(() => {
            vi.advanceTimersByTime(1);
        });

        expect(textOf(said[0])).toBe('The page is opening');
    });

    it('tells it once for all parts that wait, and again for a later wait', () => {
        const page = (waiting: readonly string[]) => (
            <MovingProvider>
                {waiting.map((said) => (
                    <OpeningShape key={said} said={said} />
                ))}
            </MovingProvider>
        );
        const pass = (time: number) => {
            act(() => {
                vi.advanceTimersByTime(time);
            });
        };
        view = mount(page(['Chapters are loading', 'Notes are loading']));
        const said = view.container.querySelector('[role="status"]');
        pass(700);
        expect(textOf(said)).toBe('Chapters are loading');

        view.rerender(page(['Notes are loading']));
        pass(700);
        expect(textOf(said)).toBe('Chapters are loading');

        view.rerender(page([]));
        expect(textOf(said)).toBe('');
        view.rerender(page(['Notes are loading']));
        pass(699);
        expect(textOf(said)).toBe('');
        pass(1);
        expect(textOf(said)).toBe('Notes are loading');
    });

    it('is heard while a window hides the rest of the page', () => {
        view = mount(<MovingProvider>page</MovingProvider>);

        expect(
            view.container
                .querySelector('[role="status"]')
                ?.getAttribute('aria-live'),
        ).toBe('polite');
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
