import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { goTo, push } from '~tests/stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { fakeBookServer } from '~tests/unit/components/editor/fakeBookServer';
import { newInstallation } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { OutlineNav } from '~/components/dashboard/OutlineNav';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { FilePicker } from '~/components/editor/FilePicker';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { NoBookYet } from '~/components/snapshot/NoBookYet';
import { manifestChanged } from '~/lib/book/editing/editRefusals';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const FILE = 'content/book/chapters/soil.md';

async function submit(): Promise<void> {
    click(document.querySelector('button[type="submit"]'));
    await settle();
}

describe('a site without a book', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        push.mockReset();
        goTo('');
    });

    it('makes the first chapter and opens it', async () => {
        const { api, sent } = fakeBookServer(() =>
            Response.json({ file: FILE, manifestSha: 'a'.repeat(64) }),
        );
        const client = await seededSnapshotClient(newInstallation());
        view = mount(
            <EditingProvider api={api}>
                <WithSnapshot client={client}>
                    <NoBookYet />
                </WithSnapshot>
            </EditingProvider>,
        );
        click(view.container.querySelector('button'));
        await settle();
        await submit();
        const [title, chapter] =
            document.querySelectorAll<HTMLInputElement>('input[lang="fa"]');
        expect(title?.getAttribute('aria-invalid')).toBe('true');
        expect(chapter?.getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(title);
        expect(sent).toEqual([]);
        type(title ?? null, ' باغ ');
        type(chapter ?? null, 'خاک');
        await submit();

        expect(sent).toEqual([
            {
                body: { chapter: 'خاک', title: 'باغ' },
                method: 'POST',
                url: '/api/book/start',
            },
        ]);
        expect(push).toHaveBeenCalledWith(
            `/edit?file=${encodeURIComponent(FILE)}`,
        );
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it.each([
        [
            'somebody else was first',
            409,
            { ...manifestChanged(), current: { manifestSha: 'a'.repeat(64) } },
            'changed after this page was opened',
        ],
        [
            'the website fails',
            500,
            { error: 'The disk is full.' },
            'Something went wrong on the website',
        ],
    ])(
        'explains inside the window that %s, and keeps both titles',
        async (_, status, answer, reason) => {
            const { api } = fakeBookServer(() =>
                Response.json(answer, { status }),
            );
            const client = await seededSnapshotClient(newInstallation());
            view = mount(
                <EditingProvider api={api}>
                    <WithSnapshot client={client}>
                        <NoBookYet />
                    </WithSnapshot>
                </EditingProvider>,
            );
            click(view.container.querySelector('button'));
            await settle();
            const [title, chapter] =
                document.querySelectorAll<HTMLInputElement>('input[lang="fa"]');
            type(title ?? null, 'باغ');
            type(chapter ?? null, 'خاک');

            await submit();

            const dialog = document.querySelector('[role="dialog"]');
            expect(textOf(dialog?.querySelector('[role="alert"]'))).toContain(
                reason,
            );
            expect(textOf(dialog)).not.toContain('Getting the latest version');
            expect([title?.value, chapter?.value]).toEqual(['باغ', 'خاک']);
            expect(push).not.toHaveBeenCalled();

            press(dialog, 'Escape');
            await settle();
            expect(
                textOf(document.querySelector('[role="alertdialog"]')),
            ).toContain('Discard what you typed?');
        },
    );

    it('waits for the first book while it is being made', async () => {
        const client = await seededSnapshotClient(newInstallation(), true);
        view = mount(
            <EditingProvider>
                <WithSnapshot client={client}>
                    <NoBookYet />
                </WithSnapshot>
            </EditingProvider>,
        );

        expect(textOf(view.container)).toContain('It is being made');
        expect(view.container.querySelector('button')).toBeNull();
    });

    it('starts the editor with the first chapter and not with an empty list', async () => {
        const { api } = fakeBookServer(() =>
            Response.json({ files: [], removed: [] }),
        );
        const client = await seededSnapshotClient(newInstallation());
        view = mount(
            <EditingProvider api={api}>
                <WithSnapshot client={client}>
                    <StructureDialogsProvider>
                        <FilePicker />
                    </StructureDialogsProvider>
                </WithSnapshot>
            </EditingProvider>,
        );
        await settle();

        expect(textOf(view.container)).toContain('There is no book yet');
        expect(view.container.querySelector('input')).toBeNull();
    });

    it('leaves the buttons of an empty outline out', () => {
        view = mount(
            <OutlineNav activePage={null} snapshot={newInstallation()} />,
        );

        expect(textOf(view.container)).toContain('No chapters yet');
        expect(view.container.querySelector('button')).toBeNull();
    });
});
