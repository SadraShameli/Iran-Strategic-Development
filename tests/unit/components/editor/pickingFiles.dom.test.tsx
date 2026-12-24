import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { FilePicker } from '~/components/editor/FilePicker';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted, settle, textOf, type } from '../dom';
import { sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';
import { fakeBookServer, NEXT_MANIFEST_SHA } from './fakeBookServer';

const push = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const FILES = ['content/book/کاشت-سبزی‌ها.md', 'content/book/water.md'];

function options(): HTMLElement[] {
    return [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];
}

describe('choosing a file', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        push.mockReset();
    });

    async function open(locale = Locale.English) {
        const answer = Promise.withResolvers<Response>();
        const { api, sent } = fakeBookServer(({ url }) =>
            url.endsWith('/content') ? Response.json({ files: FILES }) : null,
        );
        const startWriting = vi
            .spyOn(api, 'startWriting')
            .mockImplementation(async () => {
                await answer.promise;
                return {
                    file: 'content/book/new.md',
                    kind: 'saved' as never,
                    manifestSha: NEXT_MANIFEST_SHA,
                };
            });
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api} isEnabled>
                    <StructureDialogsProvider>
                        <AddEntryButton />
                        <FilePicker />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
            locale,
        );
        await settle(10);
        return {
            finish: async () => {
                await act(async () => {
                    answer.resolve(new Response());
                    await Promise.resolve();
                });
                await settle();
            },
            sent,
            startWriting,
        };
    }

    it.each(['كاشت-سبزی', 'سبزيها', 'سبزی ها'])(
        'finds «%s» in every spelling',
        async (query) => {
            await open();

            type(document.body.querySelector('input'), query);
            await settle();

            expect(options().map((option) => textOf(option))).toEqual([
                expect.stringContaining('کاشت-سبزی‌ها.md'),
            ]);
        },
    );

    it('names its list and field in the language of the page', async () => {
        await open(Locale.Persian);

        expect(
            document.body
                .querySelector('[role="listbox"]')
                ?.getAttribute('aria-label'),
        ).toBe('پرونده‌ای را برای ویرایش انتخاب کنید');
        const field = document.body.querySelector('input');
        const id = field?.getAttribute('aria-labelledby') ?? '';
        const label = document.querySelector(`#${CSS.escape(id)}`);
        expect(textOf(label)).toBe('جست‌وجوی فصل یا پرونده…');
    });

    it('starts a planned chapter once, however often it is clicked', async () => {
        const { finish, startWriting } = await open();
        const planned = options().find((option) =>
            textOf(option).endsWith('Start writing'),
        );
        if (!planned) throw new Error('nothing is planned');

        click(planned);
        click(planned);
        expect(planned.getAttribute('aria-disabled')).toBe('true');
        await finish();

        expect(startWriting).toHaveBeenCalledTimes(1);
        expect(push).toHaveBeenCalledTimes(1);
    });
});
