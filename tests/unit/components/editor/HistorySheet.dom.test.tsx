import { afterEach, describe, expect, it, vi } from 'vitest';

import { type FileVersion, VersionKind } from '~/components/editor/BookApi';
import { EditingProvider } from '~/components/editor/EditingProvider';
import {
    HistorySheet,
    type HistorySheetProps,
} from '~/components/editor/HistorySheet';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted, settle, textOf } from '../dom';
import { fakeBookServer, type SentRequest } from './fakeBookServer';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const FILE = 'content/book/part-2/vision.md';
const BASE_SHA = 'a'.repeat(64);

function version(
    revision: string,
    kind: VersionKind,
    author = 'مینا',
): FileVersion {
    return { author, date: '2026-10-09T08:30:00.000Z', kind, revision };
}

const VERSIONS = [
    version('5', VersionKind.Removed),
    version('4', VersionKind.Restored),
    version('3', VersionKind.Saved, 'local'),
    version('2', VersionKind.Created),
    version('1', VersionKind.Imported, 'importer'),
];

function button(name: string): HTMLButtonElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLButtonElement>('button'),
        ].findLast((candidate) => textOf(candidate).startsWith(name)) ?? null
    );
}

async function openCreated(): Promise<void> {
    click(button('Created'));
    await settle();
}

function rows(): string[] {
    return [...document.body.querySelectorAll(':scope ol li')].map((row) =>
        textOf(row),
    );
}

describe('HistorySheet', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.resetAllMocks();
    });

    async function render({
        locale = Locale.English,
        respond = () => null,
        versions = VERSIONS,
        ...overrides
    }: Partial<HistorySheetProps> & {
        locale?: Locale;
        respond?: (request: SentRequest) => null | Response;
        versions?: readonly FileVersion[];
    } = {}) {
        const server = fakeBookServer((request) => {
            const special = respond(request);
            if (special) return special;
            if (request.url.includes('/history')) {
                return Response.json({ versions });
            }
            if (request.url.includes('/diff')) {
                return Response.json({ after: 'متن تازه', before: 'متن کهنه' });
            }
            return Response.json({ sha256: 'b'.repeat(64) });
        });
        const props: HistorySheetProps = {
            baseSha: BASE_SHA,
            file: FILE,
            isDirty: false,
            isOpen: true,
            onOpenChange: vi.fn(),
            onRestored: vi.fn(),
            ...overrides,
        };
        view = mount(
            <EditingProvider api={server.api} isEnabled>
                <HistorySheet {...props} />
            </EditingProvider>,
            locale,
        );
        await settle();
        return { ...props, sent: server.sent };
    }

    it.each([
        [
            Locale.English,
            [
                ['Removed', 'مینا'],
                ['Earlier version restored', 'مینا'],
                ['Saved', 'Unnamed'],
                ['Created', 'مینا'],
                ['First version', 'Imported'],
            ],
        ],
        [
            Locale.Persian,
            [
                ['حذف شد', 'مینا'],
                ['نسخه قدیمی‌تر برگردانده شد', 'مینا'],
                ['ذخیره شد', 'بی‌نام'],
                ['ساخته شد', 'مینا'],
                ['نسخه نخست', 'واردشده'],
            ],
        ],
    ])('says in %s what happened and who did it', async (locale, expected) => {
        await render({ locale });

        expect(rows()).toHaveLength(expected.length);
        for (const [index, [kind = '', author = '']] of expected.entries()) {
            expect(rows()[index]?.startsWith(kind)).toBe(true);
            expect(rows()[index]).toContain(author);
        }
        expect(rows().join(' ')).not.toContain('importer');
    });

    it('explains a text without versions', async () => {
        await render({ versions: [] });

        expect(textOf(document.body)).toContain('No saved versions yet');
        expect(textOf(document.body)).toContain(
            'Every time you save, a version appears here.',
        );
    });

    it('says that the versions did not load, without the server details', async () => {
        await render({
            respond: () =>
                Response.json({ error: 'The disk is full.' }, { status: 500 }),
        });

        expect(textOf(document.body)).toContain('HTTP 500');
        expect(textOf(document.body)).not.toContain('The disk is full.');
    });

    it('compares a version with the saved text and goes back to the list', async () => {
        const { sent } = await render();

        await openCreated();

        expect(sent.at(-1)?.url).toBe(
            `/api/book/diff?file=${encodeURIComponent(FILE)}&from=2`,
        );
        expect(textOf(document.body)).toContain('متن کهنه');
        expect(textOf(document.body)).toContain('متن تازه');
        expect(textOf(document.body)).toContain('Current saved text');
        click(button('All versions'));
        expect(rows()).toHaveLength(5);
    });

    it('restores only after a second yes', async () => {
        const { onOpenChange, onRestored, sent } = await render();
        const restores = () => sent.filter(({ method }) => method === 'POST');
        await openCreated();

        click(button('Restore this version'));
        expect(
            textOf(document.body.querySelector('[role="alertdialog"]')),
        ).toContain('The current text stays in the history');
        expect(restores()).toEqual([]);
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(restores()).toEqual([
            {
                body: { file: FILE, revision: '2', sha256: BASE_SHA },
                method: 'POST',
                url: '/api/book/restore',
            },
        ]);
        expect(onRestored).toHaveBeenCalledTimes(1);
        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(toasts.success).toHaveBeenCalledTimes(1);
    });

    it('starts with the list again after a restore and after closing', async () => {
        const { onOpenChange } = await render();
        await openCreated();
        click(button('Restore this version'));
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(rows()).toHaveLength(VERSIONS.length);

        await openCreated();
        click(button('Close'));
        await settle();

        expect(onOpenChange).toHaveBeenLastCalledWith(false);
        expect(rows()).toHaveLength(VERSIONS.length);
    });

    it('restores nothing over a text that changed meanwhile', async () => {
        const { onRestored } = await render({
            respond: ({ url }) =>
                url.endsWith('/restore')
                    ? Response.json({ current: null }, { status: 409 })
                    : null,
        });
        await openCreated();

        click(button('Restore this version'));
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(toasts.error).toHaveBeenCalledWith(
            'Nothing was restored, because the text was changed in the meantime. Reload the page and try again.',
        );
        expect(onRestored).not.toHaveBeenCalled();
    });

    it('asks to save unsaved changes first', async () => {
        await render({ isDirty: true });

        await openCreated();

        expect(button('Restore this version')?.disabled).toBe(true);
        expect(textOf(document.body)).toContain(
            'Save or discard your changes before restoring',
        );
    });

    it('asks for nothing while it is closed', async () => {
        const { sent } = await render({ isOpen: false });

        expect(sent).toEqual([]);
    });
});
