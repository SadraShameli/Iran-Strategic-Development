import type { ReactNode } from 'react';

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import {
    buildResponse,
    fakeBookServer,
} from '~tests/unit/components/editor/fakeBookServer';
import { failedSnapshot } from '~tests/unit/components/fixtures';
import {
    controlledSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { RebuildButton } from '~/components/overview/RebuildButton';
import { Severity } from '~/lib/book/checks/Check';
import { BuildState } from '~/lib/book/snapshot';
import { leftToRight } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const REASON = {
    file: 'typst/book.typ',
    line: 3,
    message: 'boom',
    severity: Severity.Error,
};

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
            <EditingProvider api={api}>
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
            <EditingProvider api={api}>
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

    it('shows the new time together with the message', async () => {
        const { api } = fakeBookServer();
        const { client } = await controlledSnapshotClient(failedSnapshot());
        const reload = vi.spyOn(client, 'reload');
        toasts.success.mockImplementation(() => {
            expect(reload).toHaveBeenCalledOnce();
        });
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <RebuildButton />
                </EditingProvider>
            </WithSnapshot>,
        );

        click(button(view));
        await settle();

        expect(toasts.success).toHaveBeenCalledOnce();
        client.stop();
    });

    it.each([
        [
            Locale.English,
            'The PDF could not be updated. The list on this page says why.',
        ],
        [
            Locale.Persian,
            `${leftToRight('PDF')} به‌روز نشد. دلیل آن در همین صفحه آمده است.`,
        ],
    ])(
        'points in %s at the reasons that the page lists',
        async (locale, text) => {
            await rebuild(
                () => buildResponse(BuildState.Failed, [REASON]),
                locale,
            );

            expect(toasts.error).toHaveBeenCalledWith(text, {
                duration: Infinity,
            });
            expect(toasts.success).not.toHaveBeenCalled();
        },
    );

    it.each(Object.values(Locale))(
        'promises no list in %s when the reason is not known',
        async (locale) => {
            await rebuild(() => buildResponse(BuildState.Failed), locale);

            expect(toasts.error).toHaveBeenCalledWith(
                textIn(locale, 'overview.rebuild')('failedWithoutReason'),
                { duration: Infinity },
            );
        },
    );

    it('says that the server failed and keeps its answer under the details', async () => {
        await rebuild(() =>
            Response.json({ error: 'The disk is full.' }, { status: 500 }),
        );

        expect(toasts.error).toHaveBeenCalledTimes(1);
        const [text, { description }] = toasts.error.mock.calls[0] as [
            string,
            { description: ReactNode },
        ];
        expect(text).toBe(textIn(Locale.English, 'common.failure')('broken'));
        const shown = mount(<>{description}</>);
        expect(textOf(shown.container)).toContain('Your texts are safe');
        expect(textOf(shown.container)).not.toContain('The disk is full.');
        click(shown.container.querySelector('button'));
        expect(textOf(shown.container)).toContain(
            'HTTP 500: The disk is full.',
        );
        shown.unmount();
        expect(button(view)?.disabled).toBe(false);
    });

    it('offers the login when the session has ended', async () => {
        await rebuild(() =>
            Response.json({ error: 'Sign in first.' }, { status: 401 }),
        );

        expect(toasts.error).toHaveBeenCalledWith(
            textIn(Locale.English, 'common.failure')('signedOut'),
            expect.objectContaining({
                action: expect.objectContaining({ label: 'Log in' }) as unknown,
                duration: Infinity,
            }),
        );
    });

    it('is named in Persian', () => {
        const { api } = fakeBookServer();
        view = mount(
            <EditingProvider api={api}>
                <RebuildButton />
            </EditingProvider>,
            Locale.Persian,
        );

        expect(textOf(button(view))).toBe('تلاش دوباره');
    });
});
