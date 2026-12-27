import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted, press, textOf } from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { ViewerProvider } from '~/components/book/ViewerProvider';
import { LocationCrumbs } from '~/components/dashboard/LocationCrumbs';
import { Breadcrumb, BreadcrumbList } from '~/components/ui/breadcrumb';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { Outline } from '~/lib/book/outline';
import { navTree } from '~/lib/book/outlineTree';
import { Locale } from '~/lib/i18n/Locale';

const outline = Outline.fromSnapshot(sampleSnapshot());
const tree = navTree(bookStructure(sampleSnapshot()));

function crumbs(view: Mounted): string[] {
    return [
        ...view.container.querySelectorAll('[data-slot="breadcrumb-item"]'),
    ].map((item) => textOf(item));
}

function render(page: null | number, locale = Locale.English): Mounted {
    return mount(
        <ViewerProvider>
            <Breadcrumb>
                <BreadcrumbList>
                    <LocationCrumbs
                        location={page === null ? null : outline.locate(page)}
                        tree={tree}
                    />
                </BreadcrumbList>
            </Breadcrumb>
        </ViewerProvider>,
        locale,
    );
}

describe('LocationCrumbs', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('shows the part and the chapter of the page', () => {
        view = render(45);

        expect(crumbs(view)).toEqual(['بخش دوم', 'فصل هفتم: برداشت محصول']);
        expect(
            view.container.querySelector('[aria-current="page"]')?.textContent,
        ).toBe('فصل هفتم: برداشت محصول');
        expect(view.container.querySelector('a')?.getAttribute('href')).toBe(
            '/book?page=40',
        );
    });

    it('shows a standalone chapter, including chapter zero, without a part', () => {
        view = render(1);

        expect(crumbs(view)).toEqual(['فصل صفر: پیش از کاشت']);
    });

    it('ends at the top-level section and never shows a subsection', () => {
        view = render(31);

        expect(crumbs(view).at(-1)).toBe('آغاز فصل');
        expect(crumbs(view)).not.toContain('پشت‌بام');
        const links = [...view.container.querySelectorAll('a')];
        expect(links.at(-1)?.textContent).toBe('آغاز فصل');
        expect(links.at(-1)?.getAttribute('aria-current')).toBe('location');
        expect(links.at(-1)?.className).toContain('text-foreground');
        expect(links.at(-1)?.getAttribute('href')).toMatch(
            /^\/book\?page=\d+$/u,
        );
    });

    it('offers a part menu, and a chapter menu when there is another chapter', () => {
        view = render(45);
        const labels = () =>
            [
                ...(view?.container.querySelectorAll(
                    '[aria-label^="Choose another"]',
                ) ?? []),
            ].map((button) => button.getAttribute('aria-label'));

        expect(labels()).toContain('Choose another part');
        view.unmount();
        view = render(31);
        expect(labels()).toContain('Choose another chapter');
    });

    it('shows full titles in its menus and ticks the place where you are', () => {
        view = render(45);
        press(
            view.container.querySelector('[aria-label="Choose another part"]'),
            'Enter',
        );
        const steps = [...document.body.querySelectorAll('[role="menuitem"]')];

        expect(steps.map((step) => step.getAttribute('aria-current'))).toEqual([
            null,
            'true',
        ]);
        expect(
            steps.map((step) =>
                step.querySelector('svg')?.classList.contains('invisible'),
            ),
        ).toEqual([true, false]);
        expect(
            steps.map((step) => step.querySelector('[lang="fa"]')?.className),
        ).not.toContainEqual(expect.stringContaining('truncate'));
    });

    it('labels its menus in Persian', () => {
        view = render(45, Locale.Persian);

        expect(
            view.container.querySelector('[aria-label="انتخاب بخشی دیگر"]'),
        ).not.toBeNull();
    });

    it('shows a note', () => {
        view = render(11);

        expect(crumbs(view)).toEqual([
            'یادداشت گیاه‌شناختی: از خاک شهر تا انتخاب گلدان',
        ]);
    });

    it('renders Persian text right to left', () => {
        view = render(12);

        expect(
            view.container
                .querySelector('a[lang="fa"], [lang="fa"]')
                ?.getAttribute('dir'),
        ).toBe('rtl');
    });

    it('shows nothing before the viewer knows the page', () => {
        view = render(null);

        expect(crumbs(view)).toEqual([]);
    });
});
