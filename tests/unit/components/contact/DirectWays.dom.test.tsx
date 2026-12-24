import { afterEach, describe, expect, it, vi } from 'vitest';

import { DirectWays } from '~/components/contact/DirectWays';
import { Locale } from '~/lib/i18n/Locale';
import {
    CONTACT_EMAIL,
    INSTAGRAM_HANDLE,
    INSTAGRAM_URL,
} from '~/lib/site/contact';

import { click, mount, type Mounted, settle, textOf } from '../dom';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

describe('DirectWays', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.resetAllMocks();
    });

    async function copy(
        locale: Locale,
        writeText: (text: string) => Promise<void>,
    ): Promise<void> {
        view = mount(<DirectWays />, locale);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        click(view.container.querySelector('button'));
        await settle();
    }

    it('links the email address and Instagram, read left to right', () => {
        view = mount(<DirectWays />, Locale.Persian);
        const email = view.container.querySelector('a[href^="mailto:"]');
        const instagram = view.container.querySelector(
            `a[aria-label="@${CSS.escape(INSTAGRAM_HANDLE)}، در زبانه تازه باز می‌شود"]`,
        );

        expect(textOf(view.container.querySelector('h2'))).toBe(
            'ارتباط مستقیم',
        );
        expect(textOf(email)).toBe(CONTACT_EMAIL);
        expect(email?.getAttribute('href')).toBe(`mailto:${CONTACT_EMAIL}`);
        expect(email?.getAttribute('dir')).toBe('ltr');
        expect(instagram?.getAttribute('href')).toBe(INSTAGRAM_URL);
        expect(instagram?.getAttribute('dir')).toBe('ltr');
    });

    it('offers Instagram once to a keyboard or a screen reader', () => {
        view = mount(<DirectWays />);

        expect(
            [
                ...view.container.querySelectorAll<HTMLElement>(
                    `a[href="${CSS.escape(INSTAGRAM_URL)}"]`,
                ),
            ].filter(
                (link) =>
                    link.tabIndex === 0 &&
                    link.getAttribute('aria-hidden') !== 'true',
            ),
        ).toHaveLength(1);
    });

    it.each([
        [
            Locale.English,
            'Copy the email address',
            'Email address copied',
            'The address could not be copied. Select it and copy it.',
        ],
        [
            Locale.Persian,
            'کپی نشانی ایمیل',
            'نشانی ایمیل کپی شد',
            'نشانی کپی نشد. آن را انتخاب و دستی کپی کنید.',
        ],
    ])(
        'copies the address and says in %s whether it worked',
        async (locale, label, copied, failed) => {
            const writeText = vi.fn(() => Promise.resolve());
            await copy(locale, writeText);
            expect(
                view?.container
                    .querySelector('button')
                    ?.getAttribute('aria-label'),
            ).toBe(label);
            expect(writeText).toHaveBeenCalledWith(CONTACT_EMAIL);
            expect(toasts.success).toHaveBeenCalledWith(
                copied,
                expect.anything(),
            );
            view?.unmount();

            await copy(locale, () => Promise.reject(new Error('denied')));
            expect(toasts.error).toHaveBeenCalledWith(
                failed,
                expect.anything(),
            );
            expect(toasts.success).toHaveBeenCalledTimes(1);
        },
    );
});
