import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { RebuildButton } from '~/components/overview/RebuildButton';
import { BuildState } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import { click, mount, type Mounted, settle, textOf } from '../dom';
import { buildResponse, fakeBookServer } from '../editor/fakeBookServer';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

function button(view: Mounted | undefined): HTMLButtonElement | null {
    return view?.container.querySelector('button') ?? null;
}

describe('RebuildButton', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        toasts.error.mockReset();
        toasts.success.mockReset();
    });

    async function rebuild(
        respond: () => Response,
        locale = Locale.English,
    ): Promise<void> {
        const { api } = fakeBookServer(respond);
        view = mount(
            <EditingProvider api={api} isEnabled>
                <RebuildButton />
            </EditingProvider>,
            locale,
        );
        click(button(view));
        await settle();
    }

    it('asks the server to rebuild the book', async () => {
        const { api, sent } = fakeBookServer();
        const mounted = mount(
            <EditingProvider api={api} isEnabled>
                <RebuildButton />
            </EditingProvider>,
        );
        view = mounted;

        click(button(mounted));
        expect(button(mounted)?.disabled).toBe(true);
        await settle();

        expect(sent).toEqual([
            { body: {}, method: 'POST', url: '/api/book/build' },
        ]);
        expect(button(mounted)?.disabled).toBe(false);
        expect(toasts.success).toHaveBeenCalledWith('The PDF is up to date.');
        expect(toasts.error).not.toHaveBeenCalled();
    });

    it.each([
        [
            Locale.English,
            'The PDF could not be updated. The list on this page says why.',
        ],
        [Locale.Persian, 'PDF به‌روز نشد. دلیل آن در همین صفحه آمده است.'],
    ])('says in %s that the book failed again', async (locale, text) => {
        await rebuild(() => buildResponse(BuildState.Failed), locale);

        expect(toasts.error).toHaveBeenCalledWith(text);
        expect(toasts.success).not.toHaveBeenCalled();
    });

    it('says that the server failed, without its details', async () => {
        await rebuild(() =>
            Response.json({ error: 'The disk is full.' }, { status: 500 }),
        );

        expect(toasts.error).toHaveBeenCalledTimes(1);
        expect(toasts.error.mock.calls[0]?.[0]).toBe(
            'The request failed (HTTP 500).',
        );
        expect(button(view)?.disabled).toBe(false);
    });

    it('offers the login when the session has ended', async () => {
        await rebuild(() =>
            Response.json({ error: 'Sign in first.' }, { status: 401 }),
        );

        expect(toasts.error).toHaveBeenCalledWith(
            textIn(Locale.English, 'editor')('failure.signedOut'),
            {
                action: expect.objectContaining({ label: 'Log in' }) as unknown,
            },
        );
    });

    it('is named in Persian', () => {
        const { api } = fakeBookServer();
        view = mount(
            <EditingProvider api={api} isEnabled>
                <RebuildButton />
            </EditingProvider>,
            Locale.Persian,
        );

        expect(textOf(button(view))).toBe('تلاش دوباره');
    });

    it('is not offered to someone who may not edit', () => {
        view = mount(<RebuildButton />);

        expect(button(view)).toBeNull();
    });
});
