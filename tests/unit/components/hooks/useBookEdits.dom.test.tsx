import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
    click,
    leave,
    mount,
    type Mounted,
    point,
    press,
    roleNamed,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import {
    fakeBookServer,
    NEXT_MANIFEST_SHA,
    type SentRequest,
} from '~tests/unit/components/editor/fakeBookServer';
import {
    failedSnapshot,
    MANIFEST_SHA,
    sampleSnapshot,
} from '~tests/unit/components/fixtures';
import {
    controlledSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import type { SnapshotClient } from '~/components/snapshot/SnapshotClient';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { bookStructure } from '~/lib/book/editing/bookStructure';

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

async function reasonOfAdd(): Promise<string> {
    point(addButton());
    await settle(300);
    const reason = textOf(
        document.querySelector('[data-slot="tooltip-content"] > span'),
    );
    leave(addButton());
    return reason;
}

describe('useBookEdits', () => {
    beforeAll(() => structureDialog.load());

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
        const controlled = await controlledSnapshotClient(sampleSnapshot());
        const server = fakeBookServer(respond, controlled.store);
        client = controlled.client;
        view = mount(
            <WithSnapshot client={controlled.client}>
                <EditingProvider api={server.api}>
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
        return {
            publish: controlled.publish,
            sent: server.sent,
        };
    }

    it('holds a second change back until the page shows the first', async () => {
        const { publish, sent } = await render();
        expect(addButton()?.disabled).toBe(false);

        await moveDown();
        expect(toasts.success).toHaveBeenCalledTimes(1);
        expect(addButton()?.disabled).toBe(true);
        expect(await reasonOfAdd()).toBe(
            'The book is being updated. This works again in a moment.',
        );
        expect(await canMove()).toBe(false);

        await publish(
            sampleSnapshot({ version: 'c'.repeat(64) }),
            NEXT_MANIFEST_SHA,
        );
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

    it('works again when the earlier order came back before the page showed the change', async () => {
        const { publish } = await render();
        await moveDown();
        expect(addButton()?.disabled).toBe(true);

        await publish(sampleSnapshot());

        expect(addButton()?.disabled).toBe(false);
    });

    it('waits while the page is behind on a change of somebody else', async () => {
        const { publish } = await render();

        await publish(sampleSnapshot(), 'e'.repeat(64));

        expect(addButton()?.disabled).toBe(true);
    });

    it('lets an open menu work as soon as the page shows the change', async () => {
        const { publish } = await render();
        await moveDown();
        await openActions();
        expect(textOf(document.querySelector('[role="menu"]'))).toContain(
            'The book is being updated',
        );

        await publish(sampleSnapshot({ manifestSha: NEXT_MANIFEST_SHA }));

        expect(
            roleNamed('menuitem', 'Move down')?.dataset.disabled,
        ).toBeUndefined();
    });

    it('says that the update failed instead of promising that it works in a moment', async () => {
        const { publish } = await render();
        await moveDown();

        await publish(failedSnapshot(), NEXT_MANIFEST_SHA);

        expect(addButton()?.disabled).toBe(true);
        expect(await reasonOfAdd()).toBe(
            'The last update of the book failed, so its order cannot be changed now. The overview says what is wrong.',
        );
    });

    it('stays ready after a change that left the contents as they were', async () => {
        await render(() => Response.json({ manifestSha: MANIFEST_SHA }));

        await moveDown();

        expect(addButton()?.disabled).toBe(false);
    });

    it.each([
        [
            409,
            'The contents changed.',
            'The change was not made. The website reports: The contents changed.',
        ],
        [
            400,
            'There is no such chapter.',
            'The change was not made. The website reports: There is no such chapter.',
        ],
        [
            500,
            'The disk is full.',
            'Something went wrong on the website. Try again in a moment. If it keeps happening, tell the administrator.',
        ],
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
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        await settle();

        expect(push).toHaveBeenCalledWith(
            `/edit?file=${encodeURIComponent('content/book/prologue.md')}`,
        );
        expect(textOf(addButton())).toBe('Add');
        expect(addButton()?.disabled).toBe(true);
    });
});
