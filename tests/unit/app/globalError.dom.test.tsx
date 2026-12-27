import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import BrokenSite from '~/app/global-error';
import { problemMessages } from '~/lib/i18n/messages/en/problem';

const address = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({ usePathname: () => address.pathname }));
vi.mock('~/app/fonts', () => ({
    geist: { variable: 'geist' },
}));

const BROKEN = Object.assign(new Error('gone'), { digest: '4521' });

describe('the page for a broken site', () => {
    it.each([
        ['/dashboard', 'fa', 'rtl', 'مشکلی پیش آمد', 'تلاش دوباره', '/'],
        ['/en/book', 'en', 'ltr', 'Something went wrong', 'Try again', '/en'],
        ['/nl', 'nl', 'ltr', 'Er is iets misgegaan', 'Opnieuw proberen', '/nl'],
    ])(
        'speaks the language of %s',
        (pathname, language, direction, title, retry, home) => {
            address.pathname = pathname;
            const markup = renderToStaticMarkup(
                <BrokenSite error={BROKEN} retry={vi.fn()} />,
            );
            const page = new DOMParser().parseFromString(markup, 'text/html');
            const [opening = ''] = /<html[^>]*>/u.exec(markup) ?? [];

            expect(opening).toContain(`lang="${language}"`);
            expect(opening).toContain(`dir="${direction}"`);
            expect(page.querySelector('h1')?.textContent).toBe(title);
            expect(page.querySelector('button')?.textContent).toBe(retry);
            expect(page.querySelector('a')?.getAttribute('href')).toBe(home);
            expect(page.querySelector('main')?.textContent).toContain('4521');
        },
    );

    it('waits for the connection before it tries again', () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        address.pathname = '/en';
        const isOnline = vi.spyOn(navigator, 'onLine', 'get');
        const retry = vi.fn();
        const root = createRoot(document);
        act(() => {
            root.render(<BrokenSite error={BROKEN} retry={retry} />);
        });

        isOnline.mockReturnValue(false);
        act(() => {
            document.querySelector('button')?.click();
        });
        expect(document.querySelector('[role="status"]')?.textContent).toBe(
            problemMessages.offline,
        );
        expect(retry).not.toHaveBeenCalled();

        isOnline.mockReturnValue(true);
        act(() => {
            window.dispatchEvent(new Event('online'));
        });
        expect(retry).toHaveBeenCalledTimes(1);
        act(() => {
            root.unmount();
        });
    });
});
