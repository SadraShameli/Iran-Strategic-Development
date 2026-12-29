import { act, Activity } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { z } from 'zod';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';

import { ContactForm } from '~/components/contact/ContactForm';
import { leftToRight } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { CONTACT_EMAIL } from '~/lib/site/contact';
import { MESSAGE_LIMIT, NAME_LIMIT } from '~/lib/site/contactLimits';

const NOTE = 'چه گیاهی برای بالکن رو به شمال خوب است؟\nسپاس';
const EMAIL = 'mina@example.org';
const NAME = 'مینا';

describe('ContactForm', () => {
    let view: Mounted | undefined;
    const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

    beforeAll(async () => {
        await import('~/lib/site/contactMessage');
    });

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

    function contact(mode: 'hidden' | 'visible') {
        return (
            <Activity mode={mode}>
                <ContactForm />
            </Activity>
        );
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

    async function submit(): Promise<void> {
        act(() => {
            view?.container
                .querySelector('form')
                ?.dispatchEvent(
                    new Event('submit', { bubbles: true, cancelable: true }),
                );
        });
        await settle();
    }

    function submitButton(): HTMLButtonElement | null | undefined {
        return view?.container.querySelector('button[type="submit"]');
    }

    function sent(place = 0): unknown {
        const body = send.mock.calls[place]?.[1].body;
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

    it.each(['name', 'message'])(
        'lets the %s run the way of its first letter, and starts again on the side of the page',
        async (name) => {
            const way = () => field(name).getAttribute('dir');
            render(Locale.Persian);
            expect(way()).toBeNull();
            fill({ [name]: 'Hello.' });
            expect(way()).toBe('ltr');
            type(field(name), '۱. ');
            expect(way()).toBeNull();
            type(field(name), 'Hello.');

            await submit();
            click(view?.container.querySelector('button') ?? null);

            expect(field(name).value).toBe('');
            expect(way()).toBeNull();
        },
    );

    it.each([
        [
            Locale.English,
            [
                'Enter your name.',
                'Enter a valid email address, such as name@example.com.',
                'Write your message.',
            ],
        ],
        [
            Locale.Persian,
            [
                'نام خود را بنویسید.',
                `نشانی ایمیل را درست وارد کنید، مانند ${leftToRight('name@example.com')}.`,
                'متن پیام را بنویسید.',
            ],
        ],
    ])(
        'explains every empty field in %s and sends nothing',
        async (locale, texts) => {
            render(locale);

            await submit();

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
    ])('moves to the first wrong field, %s, for %o', async (name, values) => {
        render();
        fill(values);

        await submit();

        expect(document.activeElement).toBe(field(name));
        expect(send).not.toHaveBeenCalled();
    });

    it.each([
        [
            Locale.English,
            'Your message is 1 character too long. There is room for 5,000.',
            'Your message is 12 characters too long. There is room for 5,000.',
        ],
        [
            Locale.Dutch,
            'Uw bericht is 1 teken te lang. Er is ruimte voor 5.000.',
            'Uw bericht is 12 tekens te lang. Er is ruimte voor 5.000.',
        ],
        [
            Locale.Persian,
            'پیام شما ۱ حرف بلندتر از اندازه است. حداکثر ۵٬۰۰۰ حرف جا می‌گیرد.',
            'پیام شما ۱۲ حرف بلندتر از اندازه است. حداکثر ۵٬۰۰۰ حرف جا می‌گیرد.',
        ],
    ])(
        'says in %s how much is too long, and counts along',
        async (locale, one, twelve) => {
            render(locale);
            fill({ message: 'x'.repeat(MESSAGE_LIMIT + 12) });
            await submit();
            expect(problemOf('message')).toBe(twelve);

            type(field('message'), 'x'.repeat(MESSAGE_LIMIT + 1));
            expect(problemOf('message')).toBe(one);

            type(field('message'), 'x'.repeat(MESSAGE_LIMIT));
            expect(problemOf('message')).toBeNull();
        },
    );

    it('takes a complaint back as soon as that field changes', async () => {
        render();
        await submit();

        type(field('name'), 'M');

        expect(problemOf('name')).toBeNull();
        expect(field('name').getAttribute('aria-invalid')).toBe('false');
        expect(problemOf('email')).not.toBeNull();
    });

    it('sends the trimmed message, keeping its lines', async () => {
        render();
        fill({ email: ` ${EMAIL} `, name: ` ${NAME} ` });

        await submit();

        expect(send.mock.calls[0]?.[0]).toBe('/api/contact');
        expect(send.mock.calls[0]?.[1].method).toBe('POST');
        expect(sent()).toEqual({
            email: EMAIL,
            id: expect.any(String) as string,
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

        await submit();

        expect(sent()).toMatchObject({ website: 'https://spam.example' });
    });

    it('says that it is sending and ignores a second try meanwhile', async () => {
        const { promise, resolve } = Promise.withResolvers<Response>();
        send.mockReturnValue(promise);
        render();
        fill();

        await submit();
        expect(textOf(submitButton())).toContain('Sending…');
        expect(submitButton()?.getAttribute('aria-disabled')).toBe('true');
        await submit();
        expect(
            ['name', 'email', 'message'].map((name) => field(name).readOnly),
        ).toEqual([true, true, true]);

        expect(send).toHaveBeenCalledTimes(1);
        resolve(Response.json({}));
        await settle();
        expect(submitButton()).toBeNull();
    });

    it.each([
        [Locale.English, 'Your message was received', 'Write another message'],
        [Locale.Persian, 'پیام شما دریافت شد', 'نوشتن پیام دیگر'],
    ])(
        'confirms in %s and starts over when asked',
        async (locale, heading, again) => {
            render(locale);
            fill();
            await submit();

            expect(textOf(document.activeElement)).toBe(heading);
            expect(textOf(view?.container)).not.toContain(
                textIn(locale, 'contact')('lead'),
            );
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
            403,
            `The security check was not passed. Wait until it has finished, or reload the page, then try again. You can also write to ${CONTACT_EMAIL}.`,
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

            await submit();
            const alert = view?.container.querySelector('[role="alert"]');

            expect(textOf(alert)).toBe(text);
            expect(alert?.querySelector('a')?.getAttribute('href')).toBe(
                `mailto:${CONTACT_EMAIL}`,
            );
            expect(
                ['name', 'email', 'message'].map((name) => field(name).value),
            ).toEqual([NAME, EMAIL, NOTE]);

            type(field('message'), `${NOTE}!`);
            expect(view?.container.querySelector('[role="alert"]')).toBeNull();
        },
    );

    it('can be sent again after the connection dropped', async () => {
        send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        render();
        fill();
        await submit();
        expect(
            textOf(view?.container.querySelector('[role="alert"]')),
        ).toContain('Your message was not sent.');
        expect(submitButton()?.getAttribute('aria-disabled')).toBe('false');

        await submit();

        expect(send).toHaveBeenCalledTimes(2);
        expect(textOf(view?.container)).toContain('Your message was received');
    });

    it('names a message that is sent again the same, and a changed one anew', async () => {
        send.mockResolvedValue(Response.json({}, { status: 500 }));
        render();
        fill();
        await submit();
        await submit();
        expect(sent(1)).toEqual(sent(0));

        type(field('message'), `${NOTE}!`);
        await submit();
        const { id } = z.object({ id: z.uuid() }).parse(sent(0));
        expect(sent(2)).toMatchObject({ message: `${NOTE}!` });
        expect(sent(2)).not.toMatchObject({ id });
    });

    it('no longer says that a message was received on the next visit', async () => {
        render();
        view?.rerender(contact('visible'));
        fill();
        await submit();
        expect(view?.container.querySelector('form')).toBeNull();

        view?.rerender(contact('hidden'));
        view?.rerender(contact('visible'));

        expect(field('message').value).toBe('');
    });

    it('keeps a message that is not sent yet when the reader looks elsewhere', () => {
        render();
        view?.rerender(contact('visible'));
        fill();

        view?.rerender(contact('hidden'));
        view?.rerender(contact('visible'));

        expect(field('message').value).toBe(NOTE);
    });
});
