import { EditorView } from '@codemirror/view';
import { act, type ReactElement } from 'react';
import { Toaster } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AddEntryButton } from '~/components/editor/AddEntryButton';
import { VersionKind } from '~/components/editor/BookApi';
import { CodeEditor } from '~/components/editor/CodeEditor';
import { ConflictDialog } from '~/components/editor/ConflictDialog';
import { DiffView } from '~/components/editor/DiffView';
import { DraftAlert } from '~/components/editor/DraftAlert';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { EditorSearchBar } from '~/components/editor/EditorSearchBar';
import { SaveState } from '~/components/editor/EditorSession';
import { EditorStatusBar } from '~/components/editor/EditorStatusBar';
import { EditorToolbar } from '~/components/editor/EditorToolbar';
import { EntryActions } from '~/components/editor/EntryActions';
import { FilePicker } from '~/components/editor/FilePicker';
import { HistorySheet } from '~/components/editor/HistorySheet';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { Button } from '~/components/ui/button';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { EditRefusalCode } from '~/lib/book/editing/editRefusals';
import { EntryKind } from '~/lib/book/snapshot';
import { leftToRight } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import { click, mount, type Mounted, press, textOf } from '../dom';
import { sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';
import { fakeBookServer } from './fakeBookServer';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

const FILE = 'content/book/part-2/vision.md';
const VERSION = {
    author: 'Reader',
    date: '2026-10-09T08:30:00.000Z',
    kind: VersionKind.Saved,
    revision: '12',
};
const structure = bookStructure(sampleSnapshot());

function byText(selector: string, text: string): HTMLElement | null {
    return (
        [...document.body.querySelectorAll<HTMLElement>(selector)].find(
            (element) => textOf(element).includes(text),
        ) ?? null
    );
}

function nodeOf(kind: EntryKind, number: number): BookNode {
    const found = structure
        .flatMap((node) =>
            node.kind === EntryKind.Part ? [node, ...node.children] : [node],
        )
        .find((node) => {
            if (node.kind !== kind) return false;
            switch (node.kind) {
                case EntryKind.Chapter: {
                    return node.chapter.number === number;
                }
                case EntryKind.Note: {
                    return node.note.number === number;
                }
                case EntryKind.Part: {
                    return node.part.number === number;
                }
            }
        });
    if (!found) throw new Error(`no ${kind} ${String(number)}`);
    return found;
}

function searchBar(query: string): ReactElement {
    return (
        <EditorSearchBar
            onClose={vi.fn()}
            onNext={vi.fn()}
            onPrevious={vi.fn()}
            onQueryChange={vi.fn()}
            query={query}
        />
    );
}

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
}

describe('the editor in Persian', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function persian(element: ReactElement): Mounted {
        view = mount(element, Locale.Persian);
        return view;
    }

    async function withBook(
        element: ReactElement,
        server = fakeBookServer(),
    ): Promise<Mounted> {
        const client = await seededSnapshotClient(sampleSnapshot());
        return persian(
            <WithSnapshot client={client}>
                <EditingProvider api={server.api} isEnabled>
                    <StructureDialogsProvider>
                        {element}
                    </StructureDialogsProvider>
                    <Toaster />
                </EditingProvider>
            </WithSnapshot>,
        );
    }

    async function openMenu(node: BookNode, server = fakeBookServer()) {
        await withBook(
            <EntryActions node={node} structure={structure}>
                <Button aria-label="menu">⋯</Button>
            </EntryActions>,
            server,
        );
        press(document.body.querySelector('[aria-label="menu"]'), 'Enter');
    }

    it('shows the position, the words and the save state with Persian digits', () => {
        const { container } = persian(
            <EditorStatusBar
                column={5}
                isDirty={false}
                isKept
                line={12}
                save={SaveState.Saved}
                words={1234}
            />,
        );

        expect(textOf(container)).toContain('ذخیره شد');
        expect(textOf(container)).toContain('سطر ۱۲، ستون ۵');
        expect(
            textOf(container.querySelector('[data-slot="word-count"]')),
        ).toBe('۱٬۲۳۴ واژه');
    });

    it('labels the toolbar and points undo and the PDF pane the right way', () => {
        const { container } = persian(
            <EditorToolbar
                canSave
                isLocked={false}
                isPdfOpen
                onCommand={vi.fn()}
                onHistory={vi.fn()}
                onPdfChange={vi.fn()}
                onRedo={vi.fn()}
                onSave={vi.fn()}
                onSearch={vi.fn()}
                onUndo={vi.fn()}
                save={SaveState.Idle}
            />,
        );
        const icon = (label: string) =>
            container
                .querySelector(`:scope [aria-label="${CSS.escape(label)}"] svg`)
                ?.getAttribute('class');

        expect(
            container.querySelector('[aria-label="نیم‌فاصله"]'),
        ).not.toBeNull();
        expect(icon('واگرد')).toContain('lucide-redo');
        expect(icon('انجام دوباره')).toContain('lucide-undo');
        expect(icon('PDF کنار متن')).toContain('lucide-panel-left');
        expect(container.querySelector('kbd')?.getAttribute('dir')).toBe('ltr');
    });

    it('says what a conflict does to his text', () => {
        persian(
            <ConflictDialog
                conflict={{ current: { sha256: 'e'.repeat(64), text: 'دیگر' } }}
                failure={null}
                isBusy={false}
                mine="من"
                onKeepMine={vi.fn()}
                onTakeTheirs={vi.fn()}
            />,
        );

        const dialog = document.body.querySelector('[role="dialog"]');
        expect(textOf(dialog)).toContain(
            'تغییرهای ذخیره‌نشده شما از بین می‌رود',
        );
        expect(byText('button', 'نگه داشتن نسخه من')).not.toBeNull();
        expect(byText('button', 'برداشتن نسخه ذخیره‌شده')).not.toBeNull();
    });

    it('says when the draft was kept and that discarding it is final', () => {
        const { container } = persian(
            <DraftAlert
                draft={{
                    baseSha: null,
                    savedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
                    text: 'نیمه‌کاره',
                }}
                isFileMissing={false}
                isStale={false}
                onDiscard={vi.fn()}
                onRestore={vi.fn()}
                others={0}
            />,
        );

        expect(textOf(container)).toContain('۵ دقیقه پیش');
        expect(textOf(container)).toContain('برای همیشه پاک می‌شوند');
    });

    it('counts hidden lines and keeps the older text on the right', () => {
        const same = Array.from(
            { length: 12 },
            (_, line) => `سطر ${String(line)}`,
        );
        const { container } = persian(
            <DiffView
                after={[...same, 'تازه'].join('\n')}
                afterLabel="نسخه شما"
                before={[...same, 'کهنه'].join('\n')}
                beforeLabel="نسخه ذخیره‌شده"
            />,
        );
        const table = container.querySelector(
            ':scope [data-slot="diff-table"]',
        );

        expect(textOf(table)).toContain('۹ سطر بدون تغییر');
        expect(table?.getAttribute('dir')).toBe('rtl');
        expect(textOf(table?.firstElementChild)).toBe('نسخه ذخیره‌شده');
        expect(table?.firstElementChild?.getAttribute('dir')).toBe('rtl');
        expect(textOf(container)).toContain('+۱');
    });

    it('starts the empty search field on the right and then follows the query', () => {
        const mounted = persian(searchBar(''));
        const input = mounted.container.querySelector('input');

        expect(input?.placeholder).toBe('جست‌وجو در این پرونده…');
        expect(input?.hasAttribute('dir')).toBe(false);
        mounted.rerender(searchBar('vision'));
        expect(input?.getAttribute('dir')).toBe('auto');
    });

    it('translates CodeMirror and keeps the manuscript right to left', () => {
        const views: (EditorView | null)[] = [];
        const { container } = persian(
            <CodeEditor
                initialLine={null}
                onChange={vi.fn()}
                onCursor={vi.fn()}
                onReady={(ready) => {
                    views.push(ready);
                }}
                onSave={vi.fn()}
                onSearch={vi.fn()}
                onSearchChange={vi.fn()}
                text="# پشت‌بام"
            />,
        );
        const state = views[0]?.state;

        expect(state?.phrase('Go to line')).toBe('رفتن به سطر');
        expect(state?.phrase('replaced $ matches', 3)).toBe(
            '3 مورد جایگزین شد',
        );
        expect(state?.facet(EditorView.contentAttributes)).toContainEqual({
            'aria-label': 'متن فصل',
            lang: 'fa',
        });
        expect(
            container
                .querySelector('[data-slot="code-editor"]')
                ?.getAttribute('dir'),
        ).toBe('rtl');
    });

    it('promises that removing a chapter keeps its text', async () => {
        await openMenu(nodeOf(EntryKind.Chapter, 6));
        click(byText('[role="menuitem"]', 'برداشتن از کتاب'));

        const dialog = document.body.querySelector('[role="alertdialog"]');
        expect(textOf(dialog)).toContain('متن شما پاک نمی‌شود');
        expect(textOf(dialog)).toContain(leftToRight(FILE));
    });

    it('counts the chapters that leave with a part', async () => {
        await openMenu(nodeOf(EntryKind.Part, 2));
        click(byText('[role="menuitem"]', 'برداشتن از کتاب'));

        expect(
            textOf(document.body.querySelector('[role="alertdialog"]')),
        ).toContain('تنها فصل این بخش هم همراه آن');
    });

    it('explains a change that came too late, with a way to reload', async () => {
        await openMenu(
            nodeOf(EntryKind.Chapter, 6),
            fakeBookServer(({ url }) =>
                url.endsWith('/structure')
                    ? Response.json(
                          {
                              detail: {
                                  values: {},
                                  variant: EditRefusalCode.ManifestChanged,
                              },
                              error: 'book.yml changed',
                          },
                          { status: 409 },
                      )
                    : null,
            ),
        );
        click(byText('[role="menuitem"]', 'بردن به پایین'));
        await settle();

        const toast = document.body.querySelector('[data-sonner-toast]');
        expect(textOf(toast)).toContain(
            textIn(Locale.Persian, 'checks')('refusals.manifestChanged'),
        );
        expect(textOf(toast)).toContain('تازه کردن صفحه');
        expect(textOf(toast)).not.toContain('book.yml');
    });

    it('names every kind of entry when adding to the book', async () => {
        await withBook(<AddEntryButton />);
        click(byText('button', 'افزودن'));

        const dialog = document.body.querySelector('[role="dialog"]');
        expect(textOf(dialog)).toContain('در پایان کتاب');
        for (const kind of ['فصل', 'یادداشت', 'بخش']) {
            expect(
                dialog?.querySelector(
                    `:scope [aria-label="${CSS.escape(kind)}"]`,
                ),
            ).not.toBeNull();
        }
    });

    it('lists files with Persian sections and left-to-right paths', async () => {
        await withBook(
            <FilePicker />,
            fakeBookServer(() =>
                Response.json({ files: ['content/book/book.yml', FILE] }),
            ),
        );
        await settle();

        expect(textOf(document.body)).toContain('تنظیمات کتاب');
        expect(byText('[dir="ltr"]', 'part-2/vision.md')).not.toBeNull();
        expect(byText('[role="option"]', 'شروع نوشتن')).not.toBeNull();
    });

    it('says in Persian that the server cannot be reached', async () => {
        await withBook(
            <FilePicker />,
            fakeBookServer(() => {
                throw new TypeError('Failed to fetch');
            }),
        );
        await settle();

        expect(textOf(document.body)).toContain('ارتباط با برنامه برقرار نشد');
        expect(textOf(document.body)).not.toContain('Failed to fetch');
    });

    it('promises that restoring keeps the current text in the history', async () => {
        await withBook(
            <HistorySheet
                baseSha={null}
                file={FILE}
                isDirty={false}
                isOpen
                onOpenChange={vi.fn()}
                onRestored={vi.fn()}
            />,
            fakeBookServer(({ url }) =>
                Response.json(
                    url.includes('/history')
                        ? { versions: [VERSION] }
                        : { after: 'ب', before: 'الف' },
                ),
            ),
        );
        await settle();
        click(byText('li button', VERSION.author));
        await settle();
        click(byText('button', 'برگرداندن این نسخه'));

        const dialog = document.body.querySelector('[role="alertdialog"]');
        expect(textOf(dialog)).toContain('جای متن کنونی این پرونده را می‌گیرد');
        expect(textOf(dialog)).toContain('متن کنونی در تاریخچه می‌ماند');
    });
});
