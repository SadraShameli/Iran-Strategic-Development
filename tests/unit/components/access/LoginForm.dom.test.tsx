import { act, Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    textOf,
    type,
} from '~tests/unit/components/dom';

import { LoginForm } from '~/components/access/LoginForm';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { CONTACT_PATH } from '~/lib/site/contact';

const signIn = vi.hoisted(() => vi.fn());

vi.mock('~/lib/access/loginRequests', () => ({ signIn }));

const shown: Mounted[] = [];
const assign = vi.fn();

function field(name: string): HTMLInputElement {
    const input = page().querySelector<HTMLInputElement>(
        `input[name="${CSS.escape(name)}"]`,
    );
    if (!input) throw new Error(`no ${name} field`);
    return input;
}

function isMarked(name: string): boolean {
    return field(name).getAttribute('aria-invalid') === 'true';
}

function message(): null | string {
    return page().querySelector('[role="alert"]')?.textContent ?? null;
}

function named(label: string): Element | null {
    return page().querySelector(`[aria-label="${CSS.escape(label)}"]`);
}

function page(): HTMLElement {
    const [form] = shown;
    if (!form) throw new Error('the form is not shown');
    return form.container;
}

function problemOf(name: string): null | string {
    const id = field(name).getAttribute('aria-describedby');
    return id === null
        ? null
        : textOf(document.querySelector(`#${CSS.escape(id)}`));
}

async function submit(): Promise<void> {
    await act(async () => {
        page()
            .querySelector('form')
            ?.dispatchEvent(
                new Event('submit', { bubbles: true, cancelable: true }),
            );
        await Promise.resolve();
    });
}

describe('the login form', () => {
    beforeEach(() => {
        signIn.mockReset();
        assign.mockReset();
        shown.push(
            mount(<LoginForm nextPath="/book?page=3" />, Locale.Persian),
        );
        vi.stubGlobal('location', { assign });
    });

    afterEach(() => {
        for (const form of shown.splice(0)) form.unmount();
    });

    it('asks for each empty field at that field', async () => {
        await submit();
        expect(problemOf('email')).toBe('نشانی ایمیل خود را وارد کنید.');
        expect(problemOf('password')).toBe('گذرواژه خود را وارد کنید.');
        expect(document.activeElement).toBe(field('email'));
        expect(signIn).not.toHaveBeenCalled();
    });

    it('marks only the field that is empty', async () => {
        type(field('email'), 'reader@example.org');
        await submit();

        expect(isMarked('email')).toBe(false);
        expect(isMarked('password')).toBe(true);
        expect(document.activeElement).toBe(field('password'));
    });

    it('takes a complaint back while the reader types', async () => {
        await submit();
        type(field('email'), 'r');

        expect(isMarked('email')).toBe(false);
        expect(isMarked('password')).toBe(true);

        signIn.mockResolvedValue({ ok: false, status: 401 });
        type(field('password'), 'wrong');
        await submit();
        expect([isMarked('email'), isMarked('password')]).toEqual([true, true]);
        type(field('password'), 'better');

        expect([isMarked('email'), isMarked('password')]).toEqual([
            false,
            false,
        ]);
        expect(message()).toBeNull();
    });

    it.each([429, 500])('blames no field for status %i', async (status) => {
        signIn.mockResolvedValue({ ok: false, status });
        type(field('email'), 'reader@example.org');
        type(field('password'), 'right');
        await submit();

        expect(message()).not.toBeNull();
        expect([isMarked('email'), isMarked('password')]).toEqual([
            false,
            false,
        ]);
    });

    it('shows the password on request and hides it before it is sent', async () => {
        const t = textIn(Locale.Persian, 'access');
        click(named(t('showPassword')));
        expect(field('password').type).toBe('text');
        click(named(t('hidePassword')));
        expect(field('password').type).toBe('password');

        click(named(t('showPassword')));
        signIn.mockResolvedValue({ ok: false, status: 401 });
        type(field('email'), 'reader@example.org');
        type(field('password'), 'wrong');
        await submit();
        expect(field('password').type).toBe('password');
    });

    it('sends once and keeps both fields still meanwhile', async () => {
        signIn.mockReturnValue(Promise.withResolvers().promise);
        type(field('email'), 'reader@example.org');
        type(field('password'), 'right');
        await submit();
        await submit();

        expect(signIn).toHaveBeenCalledTimes(1);
        expect(
            [field('email'), field('password')].map((input) => input.readOnly),
        ).toEqual([true, true]);
    });

    it('tells who has no login where to ask', () => {
        const link = page().querySelector(
            `a[href="${CSS.escape(CONTACT_PATH)}"]`,
        );
        expect(textOf(link)).toBe('با ما تماس بگیرید');
    });

    it('brings the email along to another language, never the password', () => {
        expect('kept' in field('email').dataset).toBe(true);
        expect('kept' in field('password').dataset).toBe(false);
    });

    it('forgets the password and the complaint when the reader leaves, not the email', async () => {
        const login = (mode: 'hidden' | 'visible') => (
            <Activity mode={mode}>
                <LoginForm nextPath="/book" />
            </Activity>
        );
        const [form] = shown;
        form?.rerender(login('visible'));
        signIn.mockResolvedValue({ ok: false, status: 401 });
        type(field('email'), 'reader@example.org');
        type(field('password'), 'wrong');
        click(named(textIn(Locale.Persian, 'access')('showPassword')));
        await submit();
        expect(message()).not.toBeNull();

        form?.rerender(login('hidden'));
        expect(field('password').value).toBe('');
        form?.rerender(login('visible'));

        expect(field('email').value).toBe('reader@example.org');
        expect(field('password').type).toBe('password');
        expect(message()).toBeNull();
    });

    it('opens the page the reader came for', async () => {
        signIn.mockResolvedValue({ ok: true, status: 200 });
        field('email').value = ' reader@example.org ';
        field('password').value = ' spaces stay ';
        await submit();
        expect(signIn).toHaveBeenCalledWith(
            'reader@example.org',
            ' spaces stay ',
            '',
        );
        expect(assign).toHaveBeenCalledWith('/book?page=3');
    });

    it.each([
        [401, 'ایمیل یا گذرواژه درست نیست.'],
        [429, 'تلاش‌ها بیش از حد بود. ۱۵ دقیقه صبر کنید و دوباره تلاش کنید.'],
        [500, 'ورود انجام نشد. کمی بعد دوباره تلاش کنید.'],
        [
            403,
            'بررسی امنیتی تأیید نشد. صبر کنید تا تمام شود یا صفحه را تازه کنید و دوباره تلاش کنید.',
        ],
    ])('explains status %i', async (status, text) => {
        signIn.mockResolvedValue({ ok: false, status });
        field('email').value = 'reader@example.org';
        field('password').value = 'wrong';
        await submit();
        expect(message()).toBe(text);
        expect(assign).not.toHaveBeenCalled();
    });
});
