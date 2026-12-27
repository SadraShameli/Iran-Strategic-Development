import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { mount, settle, textOf, type } from '~tests/unit/components/dom';

import { ContactForm } from '~/components/contact/ContactForm';

vi.mock('~/lib/site/contactMessage', () => {
    throw new Error('offline');
});

it('leaves the check to the server when its own cannot be fetched', async () => {
    const send = vi.fn((_url: string, _init: RequestInit): Promise<Response> =>
        Promise.resolve(Response.json({})),
    );
    const view = mount(<ContactForm />);
    vi.stubGlobal('fetch', send);
    for (const [name, value] of [
        ['email', ' mina@example.org '],
        ['message', 'سلام\n'],
        ['name', 'مینا'],
    ] as const) {
        type(
            view.container.querySelector(`[name="${CSS.escape(name)}"]`),
            value,
        );
    }

    act(() => {
        view.container
            .querySelector('form')
            ?.dispatchEvent(
                new Event('submit', { bubbles: true, cancelable: true }),
            );
    });
    await settle(10);

    expect(send.mock.calls.map(([, { body }]) => body)).toEqual([
        JSON.stringify({
            email: 'mina@example.org',
            message: 'سلام',
            name: 'مینا',
            website: '',
        }),
    ]);
    expect(textOf(view.container)).toContain('Your message was sent');
    view.unmount();
});
