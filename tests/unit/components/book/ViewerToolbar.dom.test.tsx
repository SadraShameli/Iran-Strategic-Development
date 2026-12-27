import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { hideTools } from '~tests/unit/components/hiddenTools';

import {
    INITIAL_VIEWER_STATE,
    PdfViewerController,
} from '~/components/book/viewer/PdfViewerController';
import {
    type ViewerState,
    ViewerStatus,
    ViewMode,
} from '~/components/book/viewer/types';
import { ViewerTool } from '~/components/book/viewerOptions';
import {
    ViewerToolbar,
    type ViewerToolbarProps,
} from '~/components/book/ViewerToolbar';
import { PageScope } from '~/lib/book/pageScope';
import { Locale } from '~/lib/i18n/Locale';

const theme = vi.hoisted(() => ({ resolvedTheme: 'light' }));

vi.mock('next-themes', () => ({ useTheme: () => theme }));

const EVERY_TOOL = Object.values(ViewerTool);
const READY: ViewerState = {
    ...INITIAL_VIEWER_STATE,
    mode: ViewMode.Continuous,
    page: 12,
    pageCount: 60,
    status: ViewerStatus.Ready,
};

function button(name: string): HTMLElement | null {
    return document.querySelector(
        `[role="toolbar"] [aria-label="${CSS.escape(name)}"]`,
    );
}

async function choose(role: string, name: string): Promise<void> {
    await openMenu();
    click(roleNamed(role, name));
    await settle();
}

function menuNames(): string[] {
    return [
        ...document.body.querySelectorAll(
            ':scope [role="menu"] :is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"])',
        ),
    ].map((item) => {
        const keys = item.querySelector('[data-slot="dropdown-menu-shortcut"]');
        return textOf(item)
            .slice(0, textOf(item).length - textOf(keys).length)
            .trim();
    });
}

async function openMenu(label = 'More tools'): Promise<void> {
    press(
        document.querySelector(`button[aria-label="${CSS.escape(label)}"]`),
        'Enter',
    );
    await settle();
}

describe('ViewerToolbar', () => {
    let view: Mounted | undefined;
    let controller: PdfViewerController;
    const goTo = vi.fn<PdfViewerController['goTo']>();
    const setMode = vi.fn<PdfViewerController['setMode']>();

    beforeEach(() => {
        controller = new PdfViewerController(document.createElement('div'), {
            createStage: () => {
                throw new Error('not used');
            },
        });
        vi.spyOn(controller, 'goTo').mockImplementation(goTo);
        vi.spyOn(controller, 'setMode').mockImplementation(setMode);
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.restoreAllMocks();
        goTo.mockReset();
        setMode.mockReset();
        theme.resolvedTheme = 'light';
    });

    function render(
        overrides: Partial<ViewerToolbarProps> = {},
        locale = Locale.English,
    ): ViewerToolbarProps {
        const props: ViewerToolbarProps = {
            controller,
            download: null,
            editHref: '/edit?file=content/book/part-2/vision.md',
            fullscreen: {
                isFullscreen: false,
                isSupported: true,
                toggle: vi.fn(),
            },
            isRailOpen: false,
            onPageScopeChange: vi.fn(),
            onRailChange: vi.fn(),
            onShowShortcuts: vi.fn(),
            page: 12,
            pageCount: 60,
            pageScope: PageScope.All,
            sections: { next: { page: 30, top: 80 }, previous: null },
            state: READY,
            steps: { next: 40, previous: 3 },
            ...overrides,
        };
        view = mount(<ViewerToolbar {...props} />, locale);
        return props;
    }

    it.each([
        [
            Locale.English,
            'More tools',
            [
                'Previous chapter',
                'Next chapter',
                'Previous section',
                'Next section',
                'Continuous scroll',
                'Single page',
                'Two-page spread',
                'Show every page',
                'Show the pages of this chapter',
                'Page thumbnails',
                'Fullscreen',
                'Edit this page',
                'Keyboard shortcuts',
            ],
        ],
        [
            Locale.Persian,
            'ابزارهای بیشتر',
            [
                'فصل قبل',
                'فصل بعد',
                'بند قبل',
                'بند بعد',
                'پیوسته',
                'تک‌صفحه',
                'دو صفحه کنار هم',
                'نمایش همه صفحه‌ها',
                'نمایش صفحه‌های همین فصل',
                'پیش‌نمای صفحه‌ها',
                'تمام‌صفحه',
                'ویرایش این صفحه',
                'میان‌برهای صفحه‌کلید',
            ],
        ],
    ])(
        'keeps every tool in the menu when the bar has no room, in %s',
        async (locale, label, names) => {
            hideTools(...EVERY_TOOL);
            render({}, locale);

            await openMenu(label);

            expect(menuNames()).toEqual(names);
        },
    );

    it('repeats nothing in the menu that the bar still shows', async () => {
        hideTools(ViewerTool.Sections);
        render();

        await openMenu();

        expect(menuNames()).toEqual([
            'Previous section',
            'Next section',
            'Keyboard shortcuts',
        ]);
    });

    it('leaves out what this browser or book cannot do', async () => {
        hideTools(...EVERY_TOOL);
        render({
            fullscreen: {
                isFullscreen: false,
                isSupported: false,
                toggle: vi.fn(),
            },
            pageScope: null,
        });

        await openMenu();

        expect(menuNames()).not.toContain('Fullscreen');
        expect(menuNames()).not.toContain('Show every page');
    });

    it('steps to chapters and to the exact place of a section', async () => {
        hideTools(...EVERY_TOOL);
        render();

        await choose('menuitem', 'Next chapter');
        await choose('menuitem', 'Next section');

        expect(goTo).toHaveBeenNthCalledWith(1, { page: 40 });
        expect(goTo).toHaveBeenNthCalledWith(2, {
            page: 30,
            top: 80,
        });
        await openMenu();
        expect(
            roleNamed('menuitem', 'Previous section')?.dataset.disabled,
        ).toBe('');
    });

    it('changes the view from the menu and marks the current one', async () => {
        hideTools(...EVERY_TOOL);
        const props = render();

        await openMenu();
        expect(
            roleNamed('menuitemradio', 'Continuous scroll')?.getAttribute(
                'aria-checked',
            ),
        ).toBe('true');
        click(roleNamed('menuitemradio', 'Two-page spread'));
        await settle();
        await choose('menuitemradio', 'Show the pages of this chapter');
        await choose('menuitemcheckbox', 'Page thumbnails');
        await choose('menuitem', 'Fullscreen');
        await choose('menuitem', 'Keyboard shortcuts');

        expect(setMode).toHaveBeenCalledWith(ViewMode.Spread);
        expect(props.onPageScopeChange).toHaveBeenCalledWith(PageScope.Chapter);
        expect(props.onRailChange).toHaveBeenCalledWith(true);
        expect(props.fullscreen.toggle).toHaveBeenCalledTimes(1);
        expect(props.onShowShortcuts).toHaveBeenCalledTimes(1);
    });

    it('offers the same tools as buttons where there is room', () => {
        const props = render();

        click(button('Page thumbnails'));
        click(button('Next section'));
        click(button('Fullscreen'));

        expect(props.onRailChange).toHaveBeenCalledWith(true);
        expect(goTo).toHaveBeenCalledWith({ page: 30, top: 80 });
        expect(props.fullscreen.toggle).toHaveBeenCalledTimes(1);
        expect(button('Edit this page')?.getAttribute('href')).toBe(
            props.editHref,
        );
    });

    it.each([
        ['a next section', {}, false],
        ['no section', { sections: { next: null, previous: null } }, true],
        [
            'a book that still loads',
            { state: { ...READY, status: ViewerStatus.Loading } },
            true,
        ],
    ])(
        'makes the section sign as pale as its arrows with %s',
        (_, overrides, isPale) => {
            render(overrides);

            expect(
                view?.container
                    .querySelector(':scope [data-tool="sections"] > div')
                    ?.classList.contains('opacity-50'),
            ).toBe(isPale);
        },
    );

    it('keeps the edit button in its place on a page without a text', async () => {
        render({ editHref: null });
        expect(button('Edit this page')).toHaveProperty('disabled', true);

        view?.unmount();
        hideTools(...EVERY_TOOL);
        render({ editHref: null });
        await openMenu();
        expect(roleNamed('menuitem', 'Edit this page')?.dataset.disabled).toBe(
            '',
        );
    });

    it('offers the downloads in the menu when their button has no room', async () => {
        hideTools(ViewerTool.Download);
        render({
            download: {
                exports: [],
                fileName: 'book.pdf',
                href: '/api/book/pdf/1',
                range: { end: 12, pageCount: 60, start: 12 },
            },
        });

        await openMenu();
        expect(menuNames()).toEqual([
            'Download PDF',
            'Print…',
            'Choose pages…',
            'Keyboard shortcuts',
        ]);
        click(roleNamed('menuitem', 'Choose pages…'));
        await settle();

        expect(roleNamed('dialog', 'Download pages')).not.toBeNull();
    });

    it('offers a dimmed page only in dark', async () => {
        const setDimmed = vi
            .spyOn(controller, 'setDimmed')
            .mockImplementation(vi.fn());
        render();
        await openMenu();
        expect(menuNames()).toEqual(['Keyboard shortcuts']);

        view?.unmount();
        theme.resolvedTheme = 'dark';
        render();
        await choose('menuitemcheckbox', 'Dimmed page');

        expect(setDimmed).toHaveBeenCalledWith(true);
    });

    it('waits for the document before it moves or changes the layout', async () => {
        hideTools(...EVERY_TOOL);
        render({ state: { ...READY, status: ViewerStatus.Loading } });

        expect(button('Next page')).toHaveProperty('disabled', true);
        await openMenu();

        expect(roleNamed('menuitem', 'Next chapter')?.dataset.disabled).toBe(
            '',
        );
        expect(
            roleNamed('menuitemradio', 'Single page')?.dataset.disabled,
        ).toBe('');
    });
});
