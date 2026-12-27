import { EditorView } from '@codemirror/view';
import { act } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';
import { MANIFEST_SHA, sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { ChapterEditor } from '~/components/editor/ChapterEditor';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { bookLeaves, bookStructure } from '~/lib/book/editing/bookStructure';
import { titleOf } from '~/lib/book/editing/structurePlaces';

import { fakeBookServer, type SentRequest } from './fakeBookServer';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('~/components/editor/PdfPane', () => ({ PdfPane: () => null }));

const FILE = 'content/book/part-2/vision.md';
const NEW_TITLE = 'بام سبز';
const BEFORE = { sha256: '1'.repeat(64), text: '# پشت‌بام سبز شهر\n\nمتن.\n' };
const AFTER = { sha256: '2'.repeat(64), text: `# ${NEW_TITLE}\n\nمتن.\n` };

const structure = bookStructure(sampleSnapshot());

function dialog(): Element | null {
    return document.body.querySelector('[role="dialog"]');
}

function editor(): EditorView {
    const content = document.body.querySelector<HTMLElement>('.cm-content');
    const view = content ? EditorView.findFromDOM(content) : null;
    if (!view) throw new Error('no editor');
    return view;
}

async function rename(): Promise<void> {
    press(document.querySelector('[aria-label="actions"]'), 'Enter');
    await settle();
    click(roleNamed('menuitem', 'Rename'));
    await settle();
    type(dialog()?.querySelector('input') ?? null, NEW_TITLE);
    click(dialog()?.querySelector('[type="submit"]') ?? null);
    await settle(10);
}

function renames(sent: readonly SentRequest[]): SentRequest[] {
    return sent.filter(({ url }) => url.endsWith('/structure'));
}

describe('renaming the chapter that is open in the editor', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;

    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        localStorage.clear();
    });

    async function open(): Promise<{
        readonly closeText: () => void;
        readonly sent: SentRequest[];
    }> {
        const stored = { current: BEFORE };
        const { api, sent } = fakeBookServer(({ url }) => {
            if (url.endsWith('/check')) return Response.json({ problems: [] });
            if (url.includes('/content?')) return Response.json(stored.current);
            if (!url.endsWith('/structure')) return null;
            stored.current = AFTER;
            return Response.json({
                manifestSha: MANIFEST_SHA,
                text: {
                    after: AFTER.sha256,
                    before: BEFORE.sha256,
                    file: FILE,
                },
            });
        });
        const vision = bookLeaves(structure).find(
            (leaf) => titleOf(leaf) === 'پشت‌بام سبز شهر',
        );
        if (!vision) throw new Error('no chapter');
        const client = await seededSnapshotClient(sampleSnapshot());
        const page = (isOpen: boolean) => (
            <WithSnapshot client={client}>
                <EditingProvider api={api}>
                    <StructureDialogsProvider>
                        <EntryActions node={vision} structure={structure}>
                            <button aria-label="actions" type="button">
                                actions
                            </button>
                        </EntryActions>
                        {isOpen ? (
                            <ChapterEditor file={FILE} line={null} />
                        ) : null}
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>
        );
        const mounted = mount(page(true));
        view = mounted;
        await settle(10);
        return {
            closeText: () => {
                mounted.rerender(page(false));
            },
            sent,
        };
    }

    it('shows the new title in the text before the window closes', async () => {
        await open();
        expect(editor().state.doc.toString()).toBe(BEFORE.text);

        await rename();

        expect(dialog()).toBeNull();
        expect(editor().state.doc.toString()).toBe(AFTER.text);
    });

    it('reads the text again only while it is open', async () => {
        const { closeText, sent } = await open();
        const reads = () => sent.filter(({ url }) => url.includes('/content?'));

        await rename();
        const read = reads().length;
        expect(read).toBeGreaterThan(1);
        closeText();
        await rename();

        expect(renames(sent)).toHaveLength(2);
        expect(reads()).toHaveLength(read);
    });

    it('asks to save first and leaves the unsaved text alone', async () => {
        const { sent } = await open();
        act(() => {
            editor().dispatch({
                changes: { from: editor().state.doc.length, insert: 'تازه' },
                userEvent: 'input.type',
            });
        });

        await rename();

        expect(renames(sent)).toEqual([]);
        expect(textOf(dialog())).toContain('changes that are not saved yet');
        expect(editor().state.doc.toString()).toBe(`${BEFORE.text}تازه`);
    });
});
