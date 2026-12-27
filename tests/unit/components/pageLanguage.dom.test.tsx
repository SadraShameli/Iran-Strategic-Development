import type { ReactElement, ReactNode } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { persianOutside } from '~tests/stubs/persianOutside';
import { shownIn } from '~tests/stubs/shownIn';

import { ViewerProvider } from '~/components/book/ViewerProvider';
import { AppSidebar } from '~/components/dashboard/AppSidebar';
import { LocationCrumbs } from '~/components/dashboard/LocationCrumbs';
import { OpenDocumentProvider } from '~/components/dashboard/OpenDocument';
import { OutlineNavigatorDialog } from '~/components/dashboard/OutlineNavigatorDialog';
import { SiteHeader } from '~/components/dashboard/SiteHeader';
import { ConflictDialog } from '~/components/editor/ConflictDialog';
import { DraftAlert } from '~/components/editor/DraftAlert';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { FilePicker } from '~/components/editor/FilePicker';
import { FindingsList } from '~/components/editor/FindingsList';
import { freeze } from '~/components/editor/frozenTarget';
import { HistorySheet } from '~/components/editor/HistorySheet';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { LeaveDialog } from '~/components/editor/LeaveDialog';
import { StructureDialog } from '~/components/editor/StructureDialog';
import {
    StructureDialogKind,
    type StructureDialogRequest,
    StructureDialogsProvider,
} from '~/components/editor/StructureDialogs';
import { overviewPlots } from '~/components/overview/LazyPlots';
import { OverviewView } from '~/components/overview/OverviewView';
import { SearchPaletteProvider } from '~/components/search/SearchPalette';
import { SearchPaletteDialog } from '~/components/search/SearchPaletteDialog';
import { SearchResults } from '~/components/search/SearchResults';
import { NoBookYet } from '~/components/snapshot/NoBookYet';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SidebarProvider } from '~/components/ui/sidebar';
import {
    BookCheckCode,
    BookFindingVariant,
} from '~/lib/book/checks/bookCheckCodes';
import { Severity } from '~/lib/book/checks/Check';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { PlacementPosition } from '~/lib/book/editing/structureEdits';
import { findNode } from '~/lib/book/editing/structurePlacement';
import { Outline } from '~/lib/book/outline';
import { navTree } from '~/lib/book/outlineTree';
import { RevisionKind } from '~/lib/book/revisionKind';
import { SearchOrder } from '~/lib/book/search/BookSearch';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { BlockKind, type BookSnapshot, EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

import { click, focus, mount, type Mounted, press, settle, type } from './dom';
import { fakeBookServer } from './editor/fakeBookServer';
import {
    newInstallation,
    sampleSnapshot,
    translatedSnapshot,
} from './fixtures';
import { seededSnapshotClient, WithSnapshot } from './seededSnapshot';

const address = vi.hoisted(() => ({ pathname: '/dashboard', search: '' }));

vi.mock('next/navigation', () => ({
    usePathname: () => address.pathname,
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(address.search),
}));

const FILE = 'content/book/part-2/vision.md';
const LOOSE = 'content/book/loose.md';
const FINDINGS = [
    {
        code: BookCheckCode.ChapterReference,
        detail: {
            values: {
                kind: EntryKind.Chapter,
                now: 'فصل ششم: پشت‌بام سبز شهر',
                number: 6,
                reference: 'فصل ششم',
            },
            variant: BookFindingVariant.ReferenceNow,
        },
        file: FILE,
        line: 3,
        message: '',
        severity: Severity.Info,
    },
    {
        code: BookCheckCode.ManualChapterLabel,
        file: FILE,
        line: 1,
        message: '',
        severity: Severity.Warning,
    },
];
const HIT = {
    blockId: 'c6-b2',
    chapter: 6,
    kind: BlockKind.Quote,
    matchCount: 1,
    note: null,
    pages: { end: 13, start: 12 },
    score: 0.5,
    snippet: [{ match: true, text: 'آینده' }],
};
const NOTE_HIT = { ...HIT, blockId: 'n1-b1', chapter: null, note: 1 };
const OUTCOME = { hits: [HIT, NOTE_HIT], page: 1, total: 2 };
const HEADINGS = sampleSnapshot().chapters.flatMap(({ sections }) =>
    sections.map(({ title }) => title),
);
const UNTRANSLATED = sampleSnapshot({ checks: FINDINGS });
const TRANSLATED = translatedSnapshot(UNTRANSLATED);

interface Scene {
    readonly open?: () => Promise<void> | void;
    readonly pathname?: string;
    readonly search?: string;
    readonly sees: string;
    readonly show: (book: BookSnapshot) => ReactElement;
    readonly snapshot?: BookSnapshot;
}

function buttonIn(selector: string): () => Promise<void> {
    return async () => {
        click(document.body.querySelector(`:scope ${selector}`));
        await settle();
    };
}

function dialog(
    request: (
        | { readonly kind: StructureDialogKind.Insert }
        | { readonly kind: StructureDialogKind.PutBack }
        | {
              readonly kind:
                  | StructureDialogKind.Move
                  | StructureDialogKind.Remove
                  | StructureDialogKind.Rename
                  | StructureDialogKind.Start;
          }
    ) & { readonly target?: readonly [EntryKind, number] },
): (book: BookSnapshot) => ReactElement {
    return (book) => {
        const structure = bookStructure(book);
        const { kind, target } = request;
        const node =
            target === undefined
                ? null
                : (findNode(structure, {
                      kind: target[0],
                      number: target[1],
                  }) ?? null);
        const frozen = freeze(node, structure, book.manifestSha ?? '');
        const shown: StructureDialogRequest =
            kind === StructureDialogKind.Insert
                ? {
                      frozen,
                      kind,
                      kinds: [EntryKind.Note, EntryKind.Chapter],
                      position: PlacementPosition.After,
                  }
                : kind === StructureDialogKind.PutBack
                  ? {
                        frozen,
                        kind,
                        text: {
                            file: LOOSE,
                            noteLabel: 'یادداشت',
                            title: 'متنی بیرون از کتاب',
                        },
                    }
                  : { frozen, kind };
        return (
            <StructureDialog
                frozen={frozen}
                isGone={false}
                onAddAtEnd={null}
                onClose={vi.fn()}
                onCloseAutoFocus={vi.fn()}
                onGoOn={null}
                request={shown}
            />
        );
    };
}

async function openChoice(): Promise<void> {
    const [choice] = document.body.querySelectorAll<HTMLElement>(
        ':scope [role="dialog"] [role="combobox"]',
    );
    focus(choice);
    press(choice ?? null, 'Enter');
    await settle();
}

async function typeAndLeave(): Promise<void> {
    type(document.body.querySelector('[role="dialog"] input'), 'خاک');
    press(document.activeElement, 'Escape');
    await settle();
}

const SCENES: Readonly<Record<string, Scene>> = {
    'the crumbs of an open chapter and their list': {
        open: async () => {
            const [menu] = document.body.querySelectorAll<HTMLElement>(
                ':scope main [aria-haspopup="menu"]',
            );
            press(menu ?? null, 'Enter');
            await settle();
        },
        sees: '[role="menu"] a',
        show: (book) => (
            <LocationCrumbs
                location={Outline.fromSnapshot(book).locate(45)}
                tree={navTree(bookStructure(book))}
            />
        ),
    },
    'the editor with the choice of a text': {
        pathname: '/edit',
        sees: 'main [cmdk-item]',
        show: () => <FilePicker />,
    },
    'the findings under a text': {
        pathname: '/edit',
        search: `file=${FILE}`,
        sees: '#findings li',
        show: (book) => (
            <FindingsList
                book={book}
                canFixLetters={false}
                id="findings"
                onFixLetters={vi.fn()}
                onGoTo={vi.fn()}
                problems={FINDINGS}
            />
        ),
    },
    'the history of a chapter': {
        pathname: '/edit',
        search: `file=${FILE}`,
        sees: '[role="dialog"] ol li',
        show: () => (
            <HistorySheet
                baseSha={null}
                file={FILE}
                isDirty={false}
                isOpen
                onOpenChange={vi.fn()}
                onRestored={vi.fn()}
            />
        ),
    },
    'the outline window': {
        sees: '[role="dialog"] [role="option"]',
        show: (book) => (
            <OutlineNavigatorDialog
                activePage={30}
                isOpen
                onCloseAutoFocus={vi.fn()}
                onGo={vi.fn()}
                onOpenChange={vi.fn()}
                tree={navTree(bookStructure(book))}
            />
        ),
    },
    'the outline window while searching': {
        open: async () => {
            type(document.body.querySelector('[role="combobox"]'), 'پشت');
            await settle();
        },
        sees: '#outline-results [role="option"]',
        show: (book) => (
            <OutlineNavigatorDialog
                activePage={null}
                isOpen
                onCloseAutoFocus={vi.fn()}
                onGo={vi.fn()}
                onOpenChange={vi.fn()}
                tree={navTree(bookStructure(book))}
            />
        ),
    },
    'the overview': { sees: 'main [data-row]', show: () => <OverviewView /> },
    'the question after typing in a window': {
        open: typeAndLeave,
        sees: '[role="alertdialog"]',
        show: dialog({ kind: StructureDialogKind.Insert }),
    },
    'the question before discarding a draft': {
        open: buttonIn('[data-variant="outline"][aria-haspopup="dialog"]'),
        sees: '[role="alertdialog"]',
        show: () => (
            <DraftAlert
                draft={{
                    baseSha: null,
                    savedAt: '2026-10-10T08:00:00.000Z',
                    text: '# خاک',
                }}
                isFileMissing={false}
                isMine
                isStale
                onDiscard={vi.fn()}
                onLeave={vi.fn()}
                onRestore={vi.fn()}
                others={2}
            />
        ),
    },
    'the question before leaving': {
        sees: '[role="alertdialog"]',
        show: () => (
            <LeaveDialog
                isKept
                leave={{ cancel: vi.fn(), confirm: vi.fn(), isAsking: true }}
                onClosed={vi.fn()}
                onLeave={vi.fn()}
            />
        ),
    },
    'the quick search': {
        open: () => settle(200),
        sees: '[role="dialog"] [cmdk-item]',
        show: (book) => (
            <SearchPaletteDialog
                isOpen
                onCloseAutoFocus={vi.fn()}
                onNavigate={vi.fn()}
                onOpenChange={vi.fn()}
                pageCount={60}
                searcher={null}
                status={SnapshotStatus.Ready}
                structure={bookStructure(book)}
            />
        ),
    },
    'the results of the quick search': {
        open: async () => {
            type(document.body.querySelector('[cmdk-input]'), 'آینده');
            await settle(200);
        },
        sees: '[role="dialog"] [cmdk-item]',
        show: (book) => (
            <SearchPaletteDialog
                isOpen
                onCloseAutoFocus={vi.fn()}
                onNavigate={vi.fn()}
                onOpenChange={vi.fn()}
                pageCount={60}
                searcher={{ search: () => OUTCOME }}
                status={SnapshotStatus.Ready}
                structure={bookStructure(book)}
            />
        ),
    },
    'the results of the search page': {
        open: async () => {
            const [scope] = document.body.querySelectorAll<HTMLElement>(
                ':scope main [role="combobox"][data-slot="select-trigger"]',
            );
            focus(scope);
            press(scope ?? null, 'Enter');
            await settle();
        },
        pathname: '/search',
        sees: '[role="listbox"] [role="option"]',
        show: (book) => (
            <SearchResults
                filters={{
                    kind: null,
                    mode: MatchMode.Substring,
                    order: SearchOrder.BestMatch,
                    page: 1,
                    query: 'آینده',
                    scope: { kind: EntryKind.Chapter, number: 6 },
                    size: 25,
                }}
                isLoading={false}
                isPending={false}
                isReady
                onFiltersChange={vi.fn()}
                onOpen={vi.fn()}
                outcome={OUTCOME}
                pageSize={25}
                structure={bookStructure(book)}
            />
        ),
    },
    'the window that adds a note': {
        sees: '[role="dialog"] input[lang="nl"]',
        show: dialog({
            kind: StructureDialogKind.Insert,
            target: [EntryKind.Chapter, 6],
        }),
    },
    'the window that asks which version stays': {
        sees: '[role="dialog"] button',
        show: () => (
            <ConflictDialog
                conflict={{ current: { sha256: 'a', text: '# خاک' } }}
                failure={null}
                isBusy={false}
                mine="# آب"
                onBack={vi.fn()}
                onClosed={vi.fn()}
                onKeepMine={vi.fn()}
                onTakeTheirs={vi.fn()}
            />
        ),
    },
    'the window that moves a chapter, with its choices': {
        open: openChoice,
        sees: '[role="listbox"] [role="option"]',
        show: dialog({
            kind: StructureDialogKind.Move,
            target: [EntryKind.Chapter, 7],
        }),
    },
    'the window that puts a text back': {
        sees: '[role="dialog"] [role="combobox"]',
        show: dialog({ kind: StructureDialogKind.PutBack }),
    },
    'the window that renames a chapter': {
        sees: '[role="dialog"] input[lang="nl"]',
        show: dialog({
            kind: StructureDialogKind.Rename,
            target: [EntryKind.Chapter, 6],
        }),
    },
    'the window that renames a note': {
        sees: '[role="dialog"] input[lang="nl"]',
        show: dialog({
            kind: StructureDialogKind.Rename,
            target: [EntryKind.Note, 1],
        }),
    },
    'the window that starts a chapter': {
        sees: '[role="alertdialog"]',
        show: dialog({
            kind: StructureDialogKind.Start,
            target: [EntryKind.Chapter, 7],
        }),
    },
    'the window that starts the book': {
        open: buttonIn('main button'),
        sees: '[role="dialog"] input[lang="nl"]',
        show: () => <NoBookYet />,
        snapshot: newInstallation(),
    },
    'the window that takes a part out': {
        sees: '[role="alertdialog"]',
        show: dialog({
            kind: StructureDialogKind.Remove,
            target: [EntryKind.Part, 2],
        }),
    },
};

function api() {
    return fakeBookServer(({ url }) => {
        if (url.includes('/history')) {
            return Response.json({
                hasOlder: false,
                versions: [
                    {
                        author: 'Reader',
                        change: { added: 1, excerpt: 'خاک خوب', removed: 0 },
                        date: '2026-10-09T08:30:00.000Z',
                        kind: RevisionKind.Saved,
                        revision: '12',
                    },
                ],
            });
        }
        return url.endsWith('/content')
            ? Response.json({
                  files: [FILE, LOOSE, 'content/book/book.yml'],
                  removed: ['content/book/gone.md'],
                  titles: { [LOOSE]: 'متنی بیرون از کتاب' },
              })
            : null;
    }).api;
}

function Workspace({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <EditingProvider api={api()}>
            <StructureDialogsProvider>
                <ViewerProvider>
                    <OpenDocumentProvider>
                        <SearchPaletteProvider>
                            <SidebarProvider defaultOpen>
                                <AppSidebar account={{ member: null }} />
                                <SiteHeader />
                                <main>{children}</main>
                            </SidebarProvider>
                        </SearchPaletteProvider>
                    </OpenDocumentProvider>
                </ViewerProvider>
            </StructureDialogsProvider>
        </EditingProvider>
    );
}

describe.each([Locale.English, Locale.Dutch])(
    'the interface of the workspace in %s',
    (locale) => {
        let view: Mounted | undefined;

        beforeAll(async () => {
            await Promise.all([structureDialog.load(), overviewPlots.load()]);
        });

        beforeEach(() => {
            document.documentElement.lang = locale;
        });

        afterEach(() => {
            view?.unmount();
            view = undefined;
            document.body.replaceChildren();
        });

        async function open(
            name: string,
            book: BookSnapshot,
        ): Promise<string[]> {
            const scene = SCENES[name];
            if (scene === undefined) throw new Error(`no scene ${name}`);
            address.pathname = scene.pathname ?? '/dashboard';
            address.search = scene.search ?? '';
            const snapshot = scene.snapshot ?? book;
            const client = await seededSnapshotClient(snapshot);
            view = mount(
                <WithSnapshot client={client}>
                    <Workspace>
                        {scene.show(shownIn(locale, snapshot))}
                    </Workspace>
                </WithSnapshot>,
                locale,
            );
            await settle(20);
            await scene.open?.();
            expect(document.querySelector(scene.sees)).not.toBeNull();
            return persianOutside(document.body);
        }

        it.each(Object.keys(SCENES))(
            'has no Persian of its own in %s of a translated book',
            async (name) => {
                const found = await open(name, TRANSLATED);

                expect(
                    found.filter(
                        (text) =>
                            !HEADINGS.some((heading) => text.includes(heading)),
                    ),
                ).toEqual([]);
            },
        );

        it.each(Object.keys(SCENES))(
            'marks the Persian titles in %s of a book without translations',
            async (name) => {
                const found = await open(name, UNTRANSLATED);

                expect(found.filter((text) => !/^[\w-]+=/u.test(text))).toEqual(
                    [],
                );
                expect(found.filter((text) => /فصل|بخش/u.test(text))).toEqual(
                    [],
                );
            },
        );
    },
);
