import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import BrokenSite from '~/app/global-error';

const address = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({ usePathname: () => address.pathname }));
vi.mock('~/app/fonts', () => ({
    geist: { variable: 'geist' },
}));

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
                <BrokenSite
                    error={Object.assign(new Error('gone'), { digest: '4521' })}
                    retry={vi.fn()}
                />,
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
});
