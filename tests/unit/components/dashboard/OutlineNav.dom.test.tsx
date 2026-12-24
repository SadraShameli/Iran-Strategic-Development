import { afterEach, describe, expect, it, vi } from 'vitest';

import { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import {
    usePublishViewerController,
    ViewerProvider,
} from '~/components/book/ViewerProvider';
import { OutlineNav } from '~/components/dashboard/OutlineNav';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { SidebarProvider } from '~/components/ui/sidebar';
import { EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted, textOf } from '../dom';
import { sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';

const snapshot = sampleSnapshot();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

function actions(mounted: Mounted): (null | string)[] {
    return [
        ...mounted.container.querySelectorAll(
            ':scope [aria-label^="More actions for"]',
        ),
    ].map((button) => button.getAttribute('aria-label'));
}

function item(view: Mounted, key: string): HTMLElement | null {
    return view.container.querySelector<HTMLElement>(
        `:scope [data-outline-key="${CSS.escape(key)}"]`,
    );
}

function Publish({
    controller,
}: Readonly<{ controller: PdfViewerController }>) {
    usePublishViewerController(controller);
    return null;
}

function render(
    activePage: null | number,
    controller?: PdfViewerController,
    locale = Locale.English,
): Mounted {
    return mount(
        <ViewerProvider>
            {controller ? <Publish controller={controller} /> : null}
            <SidebarProvider>
                <OutlineNav activePage={activePage} snapshot={snapshot} />
            </SidebarProvider>
        </ViewerProvider>,
        locale,
    );
}

function topLevel(view: Mounted): string[] {
    return [
        ...view.container.querySelectorAll<HTMLElement>(
            ':scope [data-outline-level="top"]',
        ),
    ].map((item) => item.dataset.outline ?? '');
}

describe('OutlineNav', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('follows the book order: standalone chapters, parts and notes', () => {
        view = render(null);

        expect(topLevel(view)).toEqual([
            'chapter',
            'part',
            'note',
            'chapter',
            'part',
        ]);
        expect(textOf(item(view, 'part-1'))).toContain('بخش نخست: خاک و آب');
    });

    it('keeps parts closed until opened and shows their chapters inside', () => {
        view = render(null);

        expect(item(view, 'chapter-1')).toBeNull();
        click(
            view.container.querySelector(
                ':scope [data-outline-key="part-1"] button',
            ),
        );

        expect(textOf(item(view, 'chapter-1'))).toContain(
            'سیمای باغچه‌های شهر',
        );
    });

    it('renders book text right to left in Persian', () => {
        view = render(null);
        const title = item(view, 'chapter-6')?.querySelector('[lang="fa"]');

        expect(title?.getAttribute('dir')).toBe('rtl');
        expect(title?.className).toContain('font-persian');
    });

    it('speaks Persian around the book text', () => {
        view = render(31, undefined, Locale.Persian);

        expect(textOf(item(view, 'chapter-0'))).toContain('در برنامه');
        expect(textOf(item(view, 'chapter-6'))).toContain('۶');
        expect(
            view.container.querySelector(
                ':scope [aria-label="بستن بندهای فصل ششم"]',
            ),
        ).not.toBeNull();
    });

    it.each([Locale.English, Locale.Persian])(
        'lays the Persian outline out right to left in %s',
        (locale) => {
            view = render(null, undefined, locale);

            expect(
                item(view, 'chapter-6')?.closest('ul')?.getAttribute('dir'),
            ).toBe('rtl');
        },
    );

    it('links chapters, including chapter zero, and notes', () => {
        const mounted = render(null);
        view = mounted;

        expect(
            ['chapter-0', 'note-1', 'chapter-6'].map((key) =>
                item(mounted, key)?.querySelector('a')?.getAttribute('href'),
            ),
        ).toEqual(['/book?chapter=0', '/book?note=1', '/book?chapter=6']);
        expect(textOf(item(mounted, 'chapter-0'))).toContain('0');
    });

    it('shows planned chapters as planned', () => {
        view = render(null);

        expect(item(view, 'chapter-0')?.dataset.planned).toBe('true');
        expect(textOf(item(view, 'chapter-0'))).toContain('Planned');
        expect(item(view, 'chapter-6')?.dataset.planned).toBe('false');
        expect(textOf(item(view, 'chapter-6'))).not.toContain('Planned');
    });

    it('opens the part and highlights the chapter that holds the current page', () => {
        view = render(45);

        expect(
            item(view, 'chapter-7')?.querySelector('[data-active="true"]'),
        ).not.toBeNull();
    });

    it('highlights the section of a standalone chapter', () => {
        view = render(31);
        click(
            view.container.querySelector(
                ':scope [aria-label^="Expand subsections of"]',
            ),
        );
        const sections = [
            ...view.container.querySelectorAll<HTMLElement>(
                ':scope [data-outline="section"]',
            ),
        ];

        expect(sections).toHaveLength(2);
        expect(textOf(sections[1])).toBe('پشت‌بام');
        expect(
            sections[1]?.querySelector('[data-active="true"]'),
        ).not.toBeNull();
        expect(sections[1]?.querySelector('a')?.getAttribute('href')).toBe(
            '/book?page=30',
        );
    });

    it('collapses and re-expands the sections of a chapter', () => {
        view = render(31);
        const sectionCount = () =>
            view?.container.querySelectorAll(':scope [data-outline="section"]')
                .length;

        expect(sectionCount()).toBe(1);
        click(
            view.container.querySelector(
                ':scope [aria-label^="Collapse sections of"]',
            ),
        );
        expect(sectionCount()).toBe(0);
        click(
            view.container.querySelector(
                ':scope [aria-label^="Expand sections of"]',
            ),
        );
        expect(sectionCount()).toBe(1);
    });

    it('folds the subsections under a section independently', () => {
        view = render(31);
        const titles = () =>
            [
                ...(view?.container.querySelectorAll(
                    ':scope [data-outline="section"]',
                ) ?? []),
            ].map((section) => textOf(section));

        expect(titles()).not.toContain('پشت‌بام');
        click(
            view.container.querySelector(
                ':scope [aria-label^="Expand subsections of"]',
            ),
        );
        expect(titles()).toContain('پشت‌بام');
        click(
            view.container.querySelector(
                ':scope [aria-label^="Collapse subsections of"]',
            ),
        );
        expect(titles()).not.toContain('پشت‌بام');
    });

    it('collapses every part and chapter at once, then expands them again', () => {
        view = render(45);
        const buttonNamed = (label: string) =>
            view?.container.querySelector(
                `:scope [aria-label="${CSS.escape(label)}"]`,
            ) ?? null;

        expect(item(view, 'chapter-7')).not.toBeNull();
        click(buttonNamed('Collapse all'));
        expect(item(view, 'chapter-7')).toBeNull();
        expect(
            view.container.querySelectorAll(':scope [data-outline="section"]'),
        ).toHaveLength(0);

        click(buttonNamed('Expand all'));
        expect(item(view, 'chapter-7')).not.toBeNull();
    });

    it('highlights a note', () => {
        view = render(11);

        expect(
            item(view, 'note-1')?.querySelector('[data-active="true"]'),
        ).not.toBeNull();
    });

    it('scrolls the open viewer to the exact section instead of navigating', () => {
        const controller = new PdfViewerController(
            document.createElement('div'),
            {
                createStage: () => {
                    throw new Error('not used');
                },
            },
        );
        const goTo = vi.spyOn(controller, 'goTo');
        view = render(12, controller);

        click(
            view.container.querySelector(':scope [data-outline="section"] a'),
        );

        expect(goTo).toHaveBeenCalledWith({ page: 12, top: 120.5 });
    });

    it('offers structure actions on every entry in the live preview only', async () => {
        const client = await seededSnapshotClient(snapshot);
        view = mount(
            <WithSnapshot client={client}>
                <EditingProvider isEnabled>
                    <StructureDialogsProvider>
                        <SidebarProvider>
                            <OutlineNav activePage={null} snapshot={snapshot} />
                        </SidebarProvider>
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );

        expect(actions(view)).toEqual([
            'More actions for فصل صفر',
            'More actions for بخش نخست',
            'More actions for یادداشت گیاه‌شناختی',
            'More actions for فصل ششم',
            'More actions for بخش دوم',
        ]);
        view.unmount();
        view = render(null);
        expect(actions(view)).toEqual([]);
    });

    it('keeps each item and open part with its entry when the book reorders', () => {
        const mounted = render(null);
        view = mounted;
        click(
            mounted.container.querySelector(
                ':scope [data-outline-key="part-1"] > button',
            ),
        );
        const vision = item(mounted, 'chapter-6');
        const beforeParts = {
            ...snapshot,
            chapters: snapshot.chapters.map((chapter) =>
                chapter.part === null
                    ? chapter
                    : { ...chapter, part: chapter.part + 1 },
            ),
            entries: [
                { kind: EntryKind.Part, number: 1 },
                ...snapshot.entries.map((entry) =>
                    entry.kind === EntryKind.Part
                        ? { ...entry, number: entry.number + 1 }
                        : entry,
                ),
            ],
            parts: [
                { label: 'بخش نخست', number: 1, page: 2, title: 'بخشی تازه' },
                ...snapshot.parts.map((part) => ({
                    ...part,
                    number: part.number + 1,
                })),
            ],
        };

        mounted.rerender(
            <ViewerProvider>
                <SidebarProvider>
                    <OutlineNav activePage={null} snapshot={beforeParts} />
                </SidebarProvider>
            </ViewerProvider>,
        );

        expect(item(mounted, 'chapter-6')).toBe(vision);
        expect(
            mounted.container.querySelector<HTMLElement>(
                ':scope [data-outline-key="part-2"] > button',
            )?.dataset.state,
        ).toBe('open');
        expect(
            mounted.container.querySelector<HTMLElement>(
                ':scope [data-outline-key="part-1"] > button',
            )?.dataset.state,
        ).toBe('closed');
    });
});
