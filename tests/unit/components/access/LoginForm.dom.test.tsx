import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LoginForm } from '~/components/access/LoginForm';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted } from '../dom';

const signIn = vi.hoisted(() => vi.fn());

vi.mock('~/lib/access/authClient', () => ({
    authClient: { signIn: { email: signIn } },
}));

const shown: Mounted[] = [];
const assign = vi.fn();

function field(name: string): HTMLInputElement {
    const input = page().querySelector<HTMLInputElement>(
        `input[name="${CSS.escape(name)}"]`,
    );
    if (!input) throw new Error(`no ${name} field`);
    return input;
}

function message(): null | string {
    return page().querySelector('[role="alert"]')?.textContent ?? null;
}

function page(): HTMLElement {
    const [form] = shown;
    if (!form) throw new Error('the form is not shown');
    return form.container;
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

    it('asks for both fields before calling the server', async () => {
        await submit();
        expect(message()).toBe('ایمیل و گذرواژه را وارد کنید.');
        expect(signIn).not.toHaveBeenCalled();
    });

    it('opens the page the reader came for', async () => {
        signIn.mockResolvedValue({ error: null });
        field('email').value = ' reader@example.org ';
        field('password').value = ' spaces stay ';
        await submit();
        expect(signIn).toHaveBeenCalledWith({
            email: 'reader@example.org',
            password: ' spaces stay ',
        });
        expect(assign).toHaveBeenCalledWith('/book?page=3');
    });

    it.each([
        [401, 'ایمیل یا گذرواژه درست نیست.'],
        [429, 'تلاش‌ها بیش از حد بود. ۱۵ دقیقه صبر کنید و دوباره تلاش کنید.'],
        [500, 'ورود انجام نشد. کمی بعد دوباره تلاش کنید.'],
    ])('explains status %i', async (status, text) => {
        signIn.mockResolvedValue({ error: { status } });
        field('email').value = 'reader@example.org';
        field('password').value = 'wrong';
        await submit();
        expect(message()).toBe(text);
        expect(assign).not.toHaveBeenCalled();
    });
});
