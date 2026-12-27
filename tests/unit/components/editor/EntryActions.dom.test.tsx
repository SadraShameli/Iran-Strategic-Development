import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { MANIFEST_SHA, sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { Button } from '~/components/ui/button';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';
import { isolated } from '~/lib/i18n/bidi';

import { fakeBookServer, type SentRequest } from './fakeBookServer';

const push = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push }),
}));

const structure = bookStructure(sampleSnapshot());

function dialogButton(name: string): HTMLButtonElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLButtonElement>(
                ':scope [role="dialog"] button, :scope [role="alertdialog"] button',
            ),
        ].find((button) => textOf(button) === name) ?? null
    );
}

function menuItem(name: string): HTMLElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLElement>(
                ':scope [role="menuitem"]',
            ),
        ].find((item) => textOf(item).startsWith(name)) ?? null
    );
}

function nodeOf(key: string): BookNode {
    const found = structure
        .flatMap((node) =>
            node.kind === EntryKind.Part ? [node, ...node.children] : [node],
        )
        .find(
            (node) =>
                key ===
                (node.kind === EntryKind.Part
                    ? `part-${String(node.part.number)}`
                    : `${node.kind}-${String(node.kind === EntryKind.Chapter ? node.chapter.number : node.note.number)}`),
        );
    if (!found) throw new Error(`no ${key}`);
    return found;
}

function posted(sent: readonly SentRequest[]): SentRequest | undefined {
    return sent.find((request) => request.method === 'POST');
}

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

describe('EntryActions', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        push.mockReset();
    });

    async function render(key: string, snapshot = sampleSnapshot()) {
        const server = fakeBookServer();
        const client = await seededSnapshotClient(snapshot);
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={server.api}>
                    <StructureDialogsProvider>
                        <EntryActions node={nodeOf(key)} structure={structure}>
                            <Button aria-label="More actions">⋯</Button>
                        </EntryActions>
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        press(
            document.body.querySelector('[aria-label="More actions"]'),
            'Enter',
        );
        return server;
    }

    it('explains its three dots with the tooltip of the site', async () => {
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider api={fakeBookServer().api}>
                    <StructureDialogsProvider>
                        <EntryActions
                            node={nodeOf('chapter-6')}
                            structure={structure}
                        >
                            <Button aria-label="More actions">⋯</Button>
                        </EntryActions>
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );

        focus(view.container.querySelector('button'));

        expect(
            textOf(
                document.body.querySelector('[data-slot="tooltip-content"]'),
            ),
        ).toContain('More actions');
    });

    it('opens a written chapter in the editor', async () => {
        await render('chapter-6');

        expect(menuItem('Edit')?.getAttribute('href')).toBe(
            `/edit?file=${encodeURIComponent('content/book/part-2/vision.md')}`,
        );
        expect(menuItem('Start writing')).toBeNull();
    });

    it('starts writing a planned chapter', async () => {
        const { sent } = await render('chapter-0');

        click(menuItem('Start writing'));
        await settle();
        expect(posted(sent)).toBeUndefined();
        expect(
            textOf(document.body.querySelector('[role="alertdialog"]')),
        ).toContain('پیش از کاشت');
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(posted(sent)).toEqual({
            body: {
                entry: { kind: EntryKind.Chapter, number: 0 },
                expect: { title: 'پیش از کاشت' },
                manifestSha: MANIFEST_SHA,
            },
            method: 'POST',
            url: '/api/book/chapters/start',
        });
    });

    it('moves an entry next to its neighbour, and not past the start', async () => {
        const { sent } = await render('chapter-6');

        click(menuItem('Move down'));
        await settle();

        expect(posted(sent)?.body).toEqual({
            entry: { kind: EntryKind.Chapter, number: 6 },
            expect: { file: 'content/book/part-2/vision.md' },
            manifestSha: MANIFEST_SHA,
            op: 'move',
            placement: {
                position: 'before',
                target: { kind: EntryKind.Chapter, number: 7 },
            },
        });
        view?.unmount();
        document.body.replaceChildren();
        await render('chapter-0');
        expect(menuItem('Move up')?.dataset.disabled).toBe('');
    });

    it('renames a note with its label and title', async () => {
        const { sent } = await render('note-1');

        click(menuItem('Rename'));
        const [label, title] = [
            ...document.body.querySelectorAll<HTMLInputElement>(
                ':scope [role="dialog"] input[lang="fa"]',
            ),
        ];
        expect(label?.value).toBe('یادداشت گیاه‌شناختی');
        expect(title?.getAttribute('dir')).toBe('rtl');
        type(title ?? null, 'روش کار');
        click(dialogButton('Rename'));
        await settle();

        expect(posted(sent)?.body).toEqual({
            entry: { kind: EntryKind.Note, number: 1 },
            expect: { file: 'content/book/part-1/method-note.md' },
            label: 'یادداشت گیاه‌شناختی',
            manifestSha: MANIFEST_SHA,
            op: 'rename',
            title: 'روش کار',
        });
    });

    it('adds a chapter to a part, planned unless asked to create the file', async () => {
        const { sent } = await render('part-2');

        click(menuItem('Add a chapter to this part'));
        expect(
            document.body.querySelector(
                ':scope [role="dialog"] [aria-label="Note"]',
            ),
        ).toBeNull();
        type(
            document.body.querySelector(':scope [role="dialog"] input'),
            'آبیاری قطره‌ای',
        );
        click(dialogButton('Add'));
        await settle();

        expect(posted(sent)?.body).toEqual({
            entry: {
                kind: EntryKind.Chapter,
                title: 'آبیاری قطره‌ای',
                write: false,
            },
            expect: { title: 'پشت‌بام' },
            manifestSha: MANIFEST_SHA,
            op: 'insert',
            placement: { part: 2, position: 'end' },
        });
    });

    it('removes an entry from book.yml after saying its text is kept', async () => {
        const { sent } = await render('chapter-6');

        click(menuItem('Take out of the book'));
        const confirmation = document.body.querySelector(
            '[role="alertdialog"]',
        );
        expect(textOf(confirmation)).toContain('Its text is kept');
        expect(textOf(confirmation)).not.toContain('.md');
        click(dialogButton('Take out of the book'));
        await settle();

        expect(posted(sent)?.body).toEqual({
            entry: { kind: EntryKind.Chapter, number: 6 },
            expect: { file: 'content/book/part-2/vision.md' },
            manifestSha: MANIFEST_SHA,
            op: 'remove',
        });
    });

    it('says that a part and its planned chapters keep no name', async () => {
        await render('part-2');

        click(menuItem('Take out of the book'));

        const confirmation = textOf(
            document.body.querySelector('[role="alertdialog"]'),
        );
        expect(confirmation).toContain(
            'The name of the part and its planned chapter are not kept',
        );
        expect(confirmation).toContain(`choose “${isolated('Undo')}”`);
        expect(confirmation).not.toContain('No text is deleted');
    });

    it('waits for an update when the page does not know its book.yml', async () => {
        const { sent } = await render('chapter-6', {
            ...sampleSnapshot(),
            manifestSha: undefined,
        });

        expect(textOf(document.body.querySelector('[role="menu"]'))).toContain(
            'The book is being updated',
        );
        expect(menuItem('Rename')?.dataset.disabled).toBe('');
        expect(menuItem('Take out of the book')?.dataset.disabled).toBe('');
        expect(menuItem('Edit')?.dataset.disabled).toBeUndefined();
        expect(sent).toEqual([]);
    });
});
