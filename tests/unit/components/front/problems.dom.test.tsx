import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import BrokenWorkspacePage from '~/app/[locale]/(dashboard)/error';
import MissingWorkspacePage from '~/app/[locale]/(dashboard)/not-found';
import BrokenPage from '~/app/[locale]/error';
import { PublicProblem } from '~/components/front/PublicProblem';
import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const address = vi.hoisted(() => ({ pathname: '/nope' }));
const session = vi.hoisted(() => ({ memberId: null as null | string }));

vi.mock('next/navigation', () => ({ usePathname: () => address.pathname }));
vi.mock('~/lib/access/loginRequests', () => ({
    readMemberId: () => Promise.resolve(session.memberId),
}));

const BROKEN = new Error('gone');
const BROKEN_ON_SERVER = Object.assign(new Error('gone'), { digest: '4521' });

describe('pages for what went wrong', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        document.title = 'Overview';
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        address.pathname = '/nope';
        session.memberId = null;
    });

    function ways(): (null | string)[] {
        return [
            ...(view?.container.querySelectorAll(
                ':scope :is([data-slot="empty"], main) a[data-slot="button"]',
            ) ?? []),
        ].map((link) => link.getAttribute('href'));
    }

    it('keep the header and footer of the site on a missing page', async () => {
        view = mount(<PublicProblem hint="hint" title="title" />);
        await settle();

        expect(view.container.querySelector('header')).not.toBeNull();
        expect(view.container.querySelector('footer')).not.toBeNull();
        expect(textOf(view.container.querySelector('h1'))).toBe('title');
        expect(ways()).toEqual(['/']);
    });

    it('offer the workspace to a member', async () => {
        session.memberId = 'mina';
        view = mount(<PublicProblem hint="hint" title="title" />);
        await settle();

        expect(ways()).toEqual(['/', '/dashboard']);
    });

    it.each(LOCALES)(
        'try again, lead home and name the tab in %s, until it works',
        async (locale) => {
            const retry = vi.fn();
            const t = textIn(locale, 'common.problem');
            view = mount(
                <BrokenPage error={BROKEN_ON_SERVER} retry={retry} />,
                locale,
            );
            await settle();

            expect(document.title).toContain(t('errorTitle'));
            click(view.container.querySelector(':scope main button'));
            expect(retry).toHaveBeenCalledTimes(1);
            expect(ways()).toEqual(['/']);

            view.unmount();
            view = undefined;
            expect(document.title).toBe('Overview');
        },
    );

    it('stay in the workspace with a way to the overview', () => {
        address.pathname = '/book/x';
        view = mount(<MissingWorkspacePage />, Locale.Persian);

        expect(textOf(view.container.querySelector('h2'))).toBe(
            'این صفحه وجود ندارد',
        );
        expect(ways()).toEqual(['/dashboard']);
    });

    it.each([
        ['/book', '/dashboard'],
        ['/dashboard', '/'],
    ])('lead from a broken %s to %s', (pathname, way) => {
        address.pathname = pathname;
        view = mount(
            <BrokenWorkspacePage error={BROKEN_ON_SERVER} retry={vi.fn()} />,
        );

        expect(ways()).toEqual([way]);
    });

    it.each([BrokenPage, BrokenWorkspacePage])(
        'report what broke here, and show the number of what broke on the server',
        (Page) => {
            const report = vi.fn();
            vi.stubGlobal('reportError', report);
            const text = () => textOf(view?.container ?? null);

            view = mount(<Page error={BROKEN_ON_SERVER} retry={vi.fn()} />);
            expect(text()).toContain('Error number: 4521');
            expect(report).not.toHaveBeenCalled();

            view.rerender(<Page error={BROKEN} retry={vi.fn()} />);
            expect(text()).not.toContain('Error number');
            expect(report).toHaveBeenCalledExactlyOnceWith(BROKEN);
        },
    );
});
