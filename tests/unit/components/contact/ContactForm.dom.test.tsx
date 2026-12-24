import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ContactForm } from '~/components/contact/ContactForm';
import { Locale } from '~/lib/i18n/Locale';
import { CONTACT_EMAIL } from '~/lib/site/contact';
import { MESSAGE_LIMIT, NAME_LIMIT } from '~/lib/site/contactMessage';

import { click, mount, type Mounted, settle, textOf, type } from '../dom';

const NOTE = 'چه گیاهی برای بالکن رو به شمال خوب است؟\nسپاس';
const EMAIL = 'mina@example.org';
const NAME = 'مینا';

describe('ContactForm', () => {
    let view: Mounted | undefined;
    const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

    beforeEach(() => {
        send.mockReset();
        send.mockImplementation(async () => Response.json({}));
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    function render(locale = Locale.English): void {
        view = mount(<ContactForm />, locale);
        vi.stubGlobal('fetch', send);
    }

    function field(name: string): HTMLInputElement | HTMLTextAreaElement {
        const found = view?.container.querySelector<
            HTMLInputElement | HTMLTextAreaElement
        >(`[name="${CSS.escape(name)}"]`);
        if (!found) throw new Error(`no ${name} field`);
        return found;
    }

    function fill(
        values: Partial<Record<'email' | 'message' | 'name', string>> = {},
    ): void {
        const all = { email: EMAIL, message: NOTE, name: NAME, ...values };
        for (const [name, value] of Object.entries(all)) {
            type(field(name), value);
        }
    }

    function labelOf(name: string): string {
        const { id } = field(name);
        const label = view?.container.querySelector(
            `label[for="${CSS.escape(id)}"]`,
        );
        return textOf(label);
    }

    function problemOf(name: string): null | string {
        const id = field(name).getAttribute('aria-describedby');
        if (id === null) return null;
        const problem = document.querySelector(`#${CSS.escape(id)}`);
        return textOf(problem);
    }

    function submit(): void {
        act(() => {
            view?.container
                .querySelector('form')
                ?.dispatchEvent(
                    new Event('submit', { bubbles: true, cancelable: true }),
                );
        });
    }

    function submitButton(): HTMLButtonElement | null | undefined {
        return view?.container.querySelector('button[type="submit"]');
    }

    function sent(): unknown {
        const body = send.mock.calls[0]?.[1].body;
        return typeof body === 'string' ? JSON.parse(body) : null;
    }

    it.each([
        [Locale.English, ['Name', 'Email', 'Message'], 'Send message'],
        [Locale.Persian, ['نام', 'ایمیل', 'پیام'], 'ارسال پیام'],
    ])('labels its fields in %s', (locale, labels, action) => {
        render(locale);

        expect(['name', 'email', 'message'].map(labelOf)).toEqual(labels);
        expect(textOf(submitButton())).toBe(action);
        expect(field('email').getAttribute('dir')).toBe('ltr');
    });

    it.each([
        [
            Locale.English,
            [
                'Enter your name, up to 100 characters.',
                'Enter a valid email address, such as name@example.com.',
                'Write a message of up to 5,000 characters.',
            ],
        ],
        [
            Locale.Persian,
            [
                'نام خود را بنویسید؛ حداکثر ۱۰۰ نویسه.',
                'نشانی ایمیل را درست وارد کنید، مانند name@example.com',
                'متن پیام را بنویسید؛ حداکثر ۵٬۰۰۰ نویسه.',
            ],
        ],
    ])(
        'explains every empty field in %s and sends nothing',
        (locale, texts) => {
            render(locale);

            submit();

            expect(['name', 'email', 'message'].map(problemOf)).toEqual(texts);
            expect(field('name').getAttribute('aria-invalid')).toBe('true');
            expect(document.activeElement).toBe(field('name'));
            expect(send).not.toHaveBeenCalled();
        },
    );

    it.each([
        ['email', { email: 'mina@' }],
        ['email', { email: 'mina@', message: '' }],
        ['message', { message: ' '.repeat(3) }],
        ['message', { message: 'x'.repeat(MESSAGE_LIMIT + 1) }],
        ['name', { name: 'x'.repeat(NAME_LIMIT + 1) }],
    ])('moves to the first wrong field, %s, for %o', (name, values) => {
        render();
        fill(values);

        submit();

        expect(document.activeElement).toBe(field(name));
        expect(send).not.toHaveBeenCalled();
    });

    it('takes a complaint back as soon as that field changes', () => {
        render();
        submit();

        type(field('name'), 'M');

        expect(problemOf('name')).toBeNull();
        expect(field('name').getAttribute('aria-invalid')).toBe('false');
        expect(problemOf('email')).not.toBeNull();
    });

    it('sends the trimmed message, keeping its lines', async () => {
        render();
        fill({ email: ` ${EMAIL} `, name: ` ${NAME} ` });

        submit();
        await settle();

        expect(send.mock.calls[0]?.[0]).toBe('/api/contact');
        expect(send.mock.calls[0]?.[1].method).toBe('POST');
        expect(sent()).toEqual({
            email: EMAIL,
            message: NOTE,
            name: NAME,
            website: '',
        });
    });

    it('hides the trap for robots from people and passes on what it caught', async () => {
        render();
        const trap = field('website');
        expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
        expect(trap.tabIndex).toBe(-1);
        expect(trap.getAttribute('autocomplete')).toBe('off');
        fill();
        type(trap, 'https://spam.example');

        submit();
        await settle();

        expect(sent()).toMatchObject({ website: 'https://spam.example' });
    });

    it('says that it is sending and ignores a second try meanwhile', async () => {
        const { promise, resolve } = Promise.withResolvers<Response>();
        send.mockReturnValue(promise);
        render();
        fill();

        submit();
        expect(textOf(submitButton())).toContain('Sending…');
        expect(submitButton()?.getAttribute('aria-disabled')).toBe('true');
        submit();

        expect(send).toHaveBeenCalledTimes(1);
        resolve(Response.json({}));
        await settle();
        expect(submitButton()).toBeNull();
    });

    it.each([
        [Locale.English, 'Your message was sent', 'Write another message'],
        [Locale.Persian, 'پیام شما فرستاده شد', 'نوشتن پیام دیگر'],
    ])(
        'confirms in %s and starts over when asked',
        async (locale, heading, again) => {
            render(locale);
            fill();
            submit();
            await settle();

            expect(textOf(document.activeElement)).toBe(heading);
            expect(textOf(view?.container)).toContain(EMAIL);
            const button = view?.container.querySelector('button') ?? null;
            expect(textOf(button)).toBe(again);
            click(button);
            expect(field('message').value).toBe('');
        },
    );

    it.each([
        [
            Locale.English,
            429,
            `Too many messages have been sent. Try again in an hour, or write to ${CONTACT_EMAIL}.`,
        ],
        [
            Locale.English,
            503,
            `The form cannot send messages right now. Please write to ${CONTACT_EMAIL}.`,
        ],
        [
            Locale.English,
            500,
            `Your message was not sent. Try again, or write to ${CONTACT_EMAIL}.`,
        ],
        [
            Locale.Persian,
            429,
            `شمار پیام‌ها از حد مجاز گذشته است. یک ساعت دیگر دوباره تلاش کنید یا به ${CONTACT_EMAIL} بنویسید.`,
        ],
        [
            Locale.Persian,
            503,
            `ارسال پیام از این فرم فعلاً ممکن نیست. لطفاً به ${CONTACT_EMAIL} بنویسید.`,
        ],
        [
            Locale.Persian,
            500,
            `پیام شما فرستاده نشد. دوباره تلاش کنید یا به ${CONTACT_EMAIL} بنویسید.`,
        ],
    ])(
        'explains in %s status %i and keeps the text',
        async (locale, status, text) => {
            send.mockResolvedValue(Response.json({}, { status }));
            render(locale);
            fill();

            submit();
            await settle();
            const alert = view?.container.querySelector('[role="alert"]');

            expect(textOf(alert)).toBe(text);
            expect(alert?.querySelector('a')?.getAttribute('href')).toBe(
                `mailto:${CONTACT_EMAIL}`,
            );
            expect(
                ['name', 'email', 'message'].map((name) => field(name).value),
            ).toEqual([NAME, EMAIL, NOTE]);
        },
    );

    it('can be sent again after the connection dropped', async () => {
        send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        render();
        fill();
        submit();
        await settle();
        expect(
            textOf(view?.container.querySelector('[role="alert"]')),
        ).toContain('Your message was not sent.');
        expect(submitButton()?.getAttribute('aria-disabled')).toBe('false');

        submit();
        await settle();

        expect(send).toHaveBeenCalledTimes(2);
        expect(textOf(view?.container)).toContain('Your message was sent');
    });
});
