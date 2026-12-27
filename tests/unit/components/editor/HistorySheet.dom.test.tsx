import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import type { FileVersion } from '~/components/editor/BookApi';

import { EditingProvider } from '~/components/editor/EditingProvider';
import {
    HistorySheet,
    type HistorySheetProps,
} from '~/components/editor/HistorySheet';
import { EVERY_MINUTE } from '~/hooks/useNow';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { RevisionKind } from '~/lib/book/revisionKind';
import { Locale } from '~/lib/i18n/Locale';

import { fakeBookServer, type SentRequest } from './fakeBookServer';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const FILE = 'content/book/part-2/vision.md';
const BASE_SHA = 'a'.repeat(64);
const NEWER_SHA = 'c'.repeat(64);

function version(
    revision: string,
    kind: RevisionKind,
    author = 'مینا',
): FileVersion {
    return {
        author,
        change: null,
        date: '2026-10-09T08:30:00.000Z',
        kind,
        revision,
    };
}

const VERSIONS = [
    version('5', RevisionKind.Removed),
    version('4', RevisionKind.Restored),
    version('3', RevisionKind.Saved, 'local'),
    version('2', RevisionKind.Created),
    version('1', RevisionKind.Imported, 'importer'),
];

function button(name: string): HTMLButtonElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLButtonElement>('button'),
        ].findLast((candidate) => textOf(candidate).startsWith(name)) ?? null
    );
}

function comparison(): Element | null {
    return document.body.querySelector('[data-slot="diff-table"]');
}

function HistoryButton() {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <>
            <button
                aria-label="opener"
                onClick={() => {
                    setIsOpen(true);
                }}
                type="button"
            >
                open
            </button>
            <HistorySheet
                baseSha={BASE_SHA}
                file={FILE}
                isDirty={false}
                isOpen={isOpen}
                onOpenChange={setIsOpen}
                onRestored={vi.fn()}
            />
        </>
    );
}

function note(): string {
    return textOf(document.body.querySelector('[role="status"]'));
}

async function openCreated(): Promise<void> {
    click(button('Created'));
    await settle();
}

async function restoreIt(): Promise<void> {
    click(button('Restore this version'));
    click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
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
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={server.api}>
                    <HistorySheet {...props} />
                </EditingProvider>
            </WithSnapshot>,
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
                ['Saved', 'writer unknown'],
                ['Created', 'مینا'],
                ['Original text', 'Oct 9'],
            ],
        ],
        [
            Locale.Persian,
            [
                ['حذف شد', 'مینا'],
                ['نسخه قدیمی‌تر برگردانده شد', 'مینا'],
                ['ذخیره شد', 'نویسنده نامشخص'],
                ['ساخته شد', 'مینا'],
                ['متن آغازین', '۱۷ مهر'],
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

    it('says that the versions did not load and loads them again on request', async () => {
        let isBroken = true;
        await render({
            respond: () =>
                isBroken
                    ? Response.json(
                          { error: 'The disk is full.' },
                          { status: 500 },
                      )
                    : Response.json({ versions: [] }),
        });

        expect(textOf(document.body)).toContain('Something went wrong');
        expect(textOf(document.body)).not.toContain('HTTP');
        expect(textOf(document.body)).not.toContain('The disk is full.');

        isBroken = false;
        click(
            [...document.querySelectorAll('button')].find(
                (candidate) => textOf(candidate) === 'Try again',
            ) ?? null,
        );
        await settle();
        expect(textOf(document.body)).toContain('No saved versions yet');
    });

    it('compares a version with the saved text and goes back to the list', async () => {
        const { sent } = await render();

        await openCreated();

        expect(sent.at(-1)?.url).toBe(
            `/api/book/diff?file=${encodeURIComponent(FILE)}&from=2`,
        );
        expect(textOf(document.body)).toContain('متن کهنه');
        expect(textOf(document.body)).toContain('متن تازه');
        expect(textOf(document.body)).toContain('New: current text');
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
        let isStale = true;
        const { onRestored, sent } = await render({
            respond: ({ url }) =>
                isStale && url.endsWith('/restore')
                    ? Response.json(
                          { current: { sha256: NEWER_SHA, text: 'نو' } },
                          { status: 409 },
                      )
                    : null,
        });
        await openCreated();

        click(button('Restore this version'));
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(textOf(document.body.querySelector('[role="status"]'))).toBe(
            'Nothing was restored: the text was saved again just now. This is the comparison with the newest text. You can restore again.',
        );
        expect(onRestored).not.toHaveBeenCalled();
        expect(sent.filter(({ url }) => url.includes('/diff'))).toHaveLength(2);

        isStale = false;
        click(button('Restore this version'));
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(sent.at(-1)?.body).toMatchObject({ sha256: NEWER_SHA });
        expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('brings a text back that was deleted while its history was open', async () => {
        const answers = [{ current: null }];
        const { onRestored, sent } = await render({
            respond: ({ url }) => {
                if (!url.endsWith('/restore')) return null;
                const refused = answers.shift();
                return refused === undefined
                    ? null
                    : Response.json(refused, { status: 409 });
            },
        });
        await openCreated();

        await restoreIt();
        expect(note()).toContain(
            'Nothing was restored: this text was deleted in the meantime.',
        );
        expect(onRestored).not.toHaveBeenCalled();

        await restoreIt();
        expect(
            sent
                .filter(({ url }) => url.endsWith('/restore'))
                .map(({ body }) => body),
        ).toEqual([
            { file: FILE, revision: '2', sha256: BASE_SHA },
            { file: FILE, revision: '2', sha256: null },
        ]);
        expect(onRestored).toHaveBeenCalledTimes(1);
    });

    it('remembers the newer text on the way back to the list, and reads the list again', async () => {
        const { sent } = await render({
            respond: ({ url }) =>
                url.endsWith('/restore')
                    ? Response.json(
                          { current: { sha256: NEWER_SHA, text: 'نو' } },
                          { status: 409 },
                      )
                    : null,
        });
        await openCreated();
        await restoreIt();
        expect(sent.filter(({ url }) => url.includes('/history'))).toHaveLength(
            2,
        );

        click(button('All versions'));
        await openCreated();
        await restoreIt();

        expect(
            sent.findLast(({ url }) => url.endsWith('/restore'))?.body,
        ).toMatchObject({ sha256: NEWER_SHA });
    });

    it('gives the focus back to the button that opened it', async () => {
        const { api } = fakeBookServer(() => Response.json({ versions: [] }));
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <HistoryButton />
                </EditingProvider>
            </WithSnapshot>,
        );
        const opener = document.querySelector<HTMLElement>(
            '[aria-label="opener"]',
        );
        focus(opener);
        click(opener);
        await settle();
        expect(document.activeElement).not.toBe(opener);

        press(document.body.querySelector('[role="dialog"]'), 'Escape');
        await settle();

        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(opener);
    });

    it.each([
        ['the order of the book', MANIFEST_FILE, 'ltr', null],
        ['a chapter', FILE, 'rtl', 'fa'],
    ])('compares %s in its own direction', async (_, file, direction, lang) => {
        await render({ file });

        await openCreated();

        expect(comparison()?.getAttribute('dir')).toBe(direction);
        expect(comparison()?.getAttribute('lang')).toBe(lang);
    });

    it('runs one clock for the whole list', async () => {
        const clocks = vi.spyOn(globalThis, 'setInterval');

        await render();

        expect(rows()).toHaveLength(VERSIONS.length);
        expect(
            clocks.mock.calls.filter(([, every]) => every === EVERY_MINUTE),
        ).toHaveLength(1);
        clocks.mockRestore();
    });

    it('asks to save unsaved changes first', async () => {
        await render({ isDirty: true });

        await openCreated();

        expect(button('Restore this version')?.disabled).toBe(true);
        expect(textOf(document.body)).toContain('Save your changes first');
    });

    it('tells rows apart by what changed and marks the current text', async () => {
        const saved = version('2', RevisionKind.Saved);
        await render({
            versions: [
                {
                    ...saved,
                    change: { added: 12, excerpt: 'خاک تازه', removed: 1 },
                },
                {
                    ...version('1', RevisionKind.Created),
                    change: { added: 1, excerpt: 'باغ', removed: 0 },
                },
            ],
        });

        expect(rows()[0]).toContain('12 lines added, 1 removed');
        expect(rows()[0]).toContain('خاک تازه');
        expect(rows()[0]).toContain('Current text');
        expect(rows()[1]).toContain('1 line added');
        expect(rows()[1]).not.toContain('Current text');
    });

    it('shows what changed in the current text instead of offering to restore it', async () => {
        const { sent } = await render({
            versions: [
                version('2', RevisionKind.Saved),
                version('1', RevisionKind.Created),
            ],
        });

        click(button('Saved'));
        await settle();

        expect(sent.at(-1)?.url).toContain('from=1');
        expect(textOf(document.body)).toContain('This is the current text.');
        expect(button('Restore this version')).toBeNull();
    });

    it('explains why a deleted text or the same text cannot be restored', async () => {
        await render({
            respond: ({ url }) =>
                url.includes('/diff')
                    ? Response.json({ after: 'متن', before: 'متن' })
                    : null,
        });

        click(button('Removed'));
        await settle();
        expect(textOf(document.body)).toContain('nothing to restore');
        expect(button('Restore this version')).toBeNull();

        click(button('All versions'));
        await openCreated();
        expect(textOf(document.body)).toContain('same as the current text');
        expect(button('Restore this version')).toBeNull();
    });

    it('returns the focus to the version that was open', async () => {
        await render();
        await openCreated();

        click(button('All versions'));

        expect(textOf(document.activeElement)).toContain('Created');
    });

    it('loads older versions on request', async () => {
        const { sent } = await render({
            respond: ({ url }) =>
                url.includes('/history')
                    ? Response.json(
                          url.includes('before=2')
                              ? {
                                    versions: [
                                        version('1', RevisionKind.Created),
                                    ],
                                }
                              : {
                                    hasOlder: true,
                                    versions: [
                                        version('2', RevisionKind.Saved),
                                    ],
                                },
                      )
                    : null,
        });

        click(button('Show older versions'));
        await settle();

        expect(sent).toHaveLength(2);
        expect(rows()).toHaveLength(2);
        expect(button('Show older versions')).toBeNull();
    });

    it('asks for nothing while it is closed', async () => {
        const { sent } = await render({ isOpen: false });

        expect(sent).toEqual([]);
    });
});
