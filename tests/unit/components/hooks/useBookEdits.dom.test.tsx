import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SnapshotClient } from '~/components/snapshot/SnapshotClient';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { bookStructure } from '~/lib/book/editing/bookStructure';

import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '../dom';
import {
    fakeBookServer,
    NEXT_MANIFEST_SHA,
    type SentRequest,
} from '../editor/fakeBookServer';
import { MANIFEST_SHA, sampleSnapshot } from '../fixtures';
import { controlledSnapshotClient, WithSnapshot } from '../seededSnapshot';

const push = vi.hoisted(() => vi.fn());
const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('sonner', () => ({ toast: toasts }));

const structure = bookStructure(sampleSnapshot());
const [prologue] = structure;
if (!prologue) throw new Error('the sample book is empty');
const FIRST = prologue;

function addButton(): HTMLButtonElement | null {
    return document.querySelector('button:not([aria-label])');
}

async function canMove(): Promise<boolean> {
    await openActions();
    const isDisabled =
        roleNamed('menuitem', 'Move down')?.dataset.disabled !== undefined;
    await closeActions();
    return !isDisabled;
}

async function closeActions(): Promise<void> {
    press(document.querySelector('[role="menu"]'), 'Escape');
    await settle();
}

async function moveDown(): Promise<void> {
    await openActions();
    click(roleNamed('menuitem', 'Move down'));
    await settle();
}

async function openActions(): Promise<void> {
    press(document.querySelector('[aria-label="actions"]'), 'Enter');
    await settle();
}

describe('useBookEdits', () => {
    let view: Mounted | undefined;
    let client: SnapshotClient | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        client?.stop();
        client = undefined;
        document.body.replaceChildren();
        vi.resetAllMocks();
    });

    async function render(respond?: (request: SentRequest) => null | Response) {
        const server = fakeBookServer(respond);
        const controlled = await controlledSnapshotClient(sampleSnapshot());
        client = controlled.client;
        view = mount(
            <WithSnapshot client={controlled.client}>
                <EditingProvider api={server.api} isEnabled>
                    <StructureDialogsProvider>
                        <AddEntryButton />
                        <EntryActions node={FIRST} structure={structure}>
                            <button aria-label="actions" type="button">
                                actions
                            </button>
                        </EntryActions>
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        return { publish: controlled.publish, sent: server.sent };
    }

    it('holds a second change back until the page shows the first', async () => {
        const { publish, sent } = await render();
        expect(addButton()?.disabled).toBe(false);

        await moveDown();
        expect(toasts.success).toHaveBeenCalledTimes(1);
        expect(addButton()?.disabled).toBe(true);
        expect(addButton()?.title).toBe(
            'The book is being updated. This works again in a moment.',
        );
        expect(await canMove()).toBe(false);

        await publish(sampleSnapshot({ version: 'c'.repeat(64) }));
        expect(addButton()?.disabled).toBe(true);
        expect(await canMove()).toBe(false);
        expect(sent).toHaveLength(1);

        await publish(
            sampleSnapshot({
                manifestSha: NEXT_MANIFEST_SHA,
                version: 'd'.repeat(64),
            }),
        );
        expect(addButton()?.disabled).toBe(false);
        await moveDown();

        expect(sent.map(({ body }) => body)).toEqual([
            expect.objectContaining({ manifestSha: MANIFEST_SHA }),
            expect.objectContaining({ manifestSha: NEXT_MANIFEST_SHA }),
        ]);
    });

    it('stays ready after a change that left the contents as they were', async () => {
        await render(() => Response.json({ manifestSha: MANIFEST_SHA }));

        await moveDown();

        expect(addButton()?.disabled).toBe(false);
    });

    it.each([
        [409, 'The contents changed.', 'The contents changed.'],
        [400, 'There is no such chapter.', 'There is no such chapter.'],
        [500, 'The disk is full.', 'The request failed (HTTP 500).'],
    ])(
        'stays ready after a refusal with %i and says why',
        async (status, error, shown) => {
            await render(() => Response.json({ error }, { status }));

            await moveDown();

            expect(toasts.error.mock.calls[0]?.[0]).toBe(shown);
            expect(toasts.success).not.toHaveBeenCalled();
            expect(addButton()?.disabled).toBe(false);
        },
    );

    it('opens the new file of a chapter that was only planned', async () => {
        await render(() =>
            Response.json({
                file: 'content/book/prologue.md',
                manifestSha: NEXT_MANIFEST_SHA,
            }),
        );

        await openActions();
        click(roleNamed('menuitem', 'Start writing'));
        await settle();

        expect(push).toHaveBeenCalledWith(
            `/edit?file=${encodeURIComponent('content/book/prologue.md')}`,
        );
        expect(textOf(addButton())).toBe('Add');
        expect(addButton()?.disabled).toBe(true);
    });
});
