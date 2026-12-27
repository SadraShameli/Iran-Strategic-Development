import { act, createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted } from '~tests/unit/components/dom';

import type { ThumbnailTask } from '~/components/book/viewer/types';

import {
    ThumbnailRail,
    type ThumbnailRailProps,
    type ThumbnailRenderer,
} from '~/components/book/ThumbnailRail';
import { Locale } from '~/lib/i18n/Locale';

vi.mock('next/image', () => ({
    default: ({
        alt,
        onLoad,
        src,
    }: {
        alt: string;
        onLoad: () => void;
        src: string;
    }) => createElement('img', { alt, onLoad, src }),
}));

class FakeIntersectionObserver {
    static readonly instances: FakeIntersectionObserver[] = [];
    readonly #callback: IntersectionObserverCallback;
    readonly observed = new Set<Element>();
    readonly options: IntersectionObserverInit | undefined;

    constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
    ) {
        this.#callback = callback;
        this.options = options;
        FakeIntersectionObserver.instances.push(this);
    }

    disconnect(): void {
        this.observed.clear();
    }

    observe(element: Element): void {
        this.observed.add(element);
    }

    show(elements: readonly Element[], isIntersecting: boolean): void {
        act(() => {
            this.#callback(
                elements.map(
                    (target) =>
                        ({
                            isIntersecting,
                            target,
                        }) as IntersectionObserverEntry,
                ),
                this as unknown as IntersectionObserver,
            );
        });
    }

    unobserve(element: Element): void {
        this.observed.delete(element);
    }
}

function firstSrc(view: Mounted): null | string {
    return itemOf(view, 1).querySelector('img')?.getAttribute('src') ?? null;
}

function itemOf(view: Mounted, page: number): HTMLLIElement {
    const item = view.container.querySelector<HTMLLIElement>(
        `:scope li[data-page="${CSS.escape(String(page))}"]`,
    );
    if (!item) throw new Error(`no thumbnail for page ${String(page)}`);
    return item;
}

function latestObserver(): FakeIntersectionObserver {
    const observer = FakeIntersectionObserver.instances.at(-1);
    if (!observer) throw new Error('no observer');
    return observer;
}

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

function thumbnails(view: Mounted): HTMLButtonElement[] {
    return [
        ...view.container.querySelectorAll<HTMLButtonElement>(
            ':scope [data-slot="thumbnail"]',
        ),
    ];
}

describe('ThumbnailRail', () => {
    let view: Mounted | undefined;
    let cancels: ReturnType<typeof vi.fn>[];
    let draws: PromiseWithResolvers<undefined>[];
    let revoked: string[];

    beforeEach(() => {
        FakeIntersectionObserver.instances.length = 0;
        cancels = [];
        draws = [];
        revoked = [];
        let made = 0;
        vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
            (callback: BlobCallback) => {
                callback(new Blob(['thumbnail']));
            },
        );
        vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
            made += 1;
            return `blob:thumbnail-${String(made)}`;
        });
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
            revoked.push(url);
        });
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    function render(locale: Locale = Locale.English) {
        const renderThumbnail = vi.fn<ThumbnailRenderer['renderThumbnail']>(
            (): ThumbnailTask => {
                const cancel = vi.fn();
                const draw = Promise.withResolvers<undefined>();
                cancels.push(cancel);
                draws.push(draw);
                return { cancel, promise: draw.promise };
            },
        );
        const renderer: ThumbnailRenderer = { renderThumbnail };
        const props: ThumbnailRailProps = {
            isDimmed: false,
            onSelect: vi.fn(),
            page: 2,
            pageAspect: 1.5,
            pages: { end: 5, start: 1 },
            renderer,
            source: '/a.pdf',
        };
        const mounted = mount(<ThumbnailRail {...props} />, locale);
        view = mounted;
        return { mounted, props, renderer, renderThumbnail };
    }

    it('lists every page and marks the current one', () => {
        const { mounted } = render();
        const items = thumbnails(mounted);

        expect(items.map((item) => item.getAttribute('aria-label'))).toEqual([
            'Page 1',
            'Page 2',
            'Page 3',
            'Page 4',
            'Page 5',
        ]);
        expect(items[1]?.getAttribute('aria-current')).toBe('page');
        expect(items[0]?.hasAttribute('aria-current')).toBe(false);
    });

    it('scrolls to the row of the current page, also when the pages arrive later', () => {
        const scrolled: (string | undefined)[] = [];
        Element.prototype.scrollIntoView = function (this: Element) {
            scrolled.push(
                this instanceof HTMLElement ? this.dataset.page : undefined,
            );
        };
        const { mounted, props } = render();
        mounted.rerender(
            <ThumbnailRail {...props} pages={{ end: 0, start: 1 }} />,
        );
        scrolled.length = 0;
        mounted.rerender(<ThumbnailRail {...props} />);

        expect(scrolled).toEqual(['2']);
    });

    it('numbers the pages in Persian and still draws the right ones', () => {
        const { mounted, props, renderThumbnail } = render(Locale.Persian);
        const second = thumbnails(mounted)[1];

        expect(second?.getAttribute('aria-label')).toBe('صفحه ۲');
        expect(second?.textContent).toBe('۲');
        latestObserver().show([itemOf(mounted, 2)], true);
        click(second ?? null);

        expect(renderThumbnail.mock.calls[0]?.[0]).toBe(2);
        expect(props.onSelect).toHaveBeenCalledWith(2);
    });

    it('lists only the pages it is given', () => {
        const { mounted, props } = render();
        mounted.rerender(
            <ThumbnailRail {...props} pages={{ end: 4, start: 3 }} />,
        );

        expect(
            thumbnails(mounted).map((item) => item.getAttribute('aria-label')),
        ).toEqual(['Page 3', 'Page 4']);
    });

    it('jumps to a page when its thumbnail is clicked', () => {
        const { mounted, props } = render();

        click(thumbnails(mounted)[3] ?? null);

        expect(props.onSelect).toHaveBeenCalledWith(4);
    });

    it('draws only the thumbnails that scroll into view, off screen', () => {
        const { mounted, renderThumbnail } = render();

        latestObserver().show([itemOf(mounted, 1), itemOf(mounted, 2)], true);

        expect(renderThumbnail.mock.calls).toEqual([
            [1, expect.any(HTMLCanvasElement), expect.any(Number)],
            [2, expect.any(HTMLCanvasElement), expect.any(Number)],
        ]);
        expect(mounted.container.querySelector('canvas')).toBeNull();
    });

    it('shows a thumbnail once its drawing is ready', async () => {
        const { mounted } = render();
        latestObserver().show([itemOf(mounted, 1)], true);

        expect(firstSrc(mounted)).toBeNull();
        draws[0]?.resolve(undefined);
        await settle();

        expect(firstSrc(mounted)).toBe('blob:thumbnail-1');
    });

    it('stops drawing a thumbnail that scrolls away', () => {
        const { mounted } = render();
        const observer = latestObserver();

        observer.show([itemOf(mounted, 1)], true);
        observer.show([itemOf(mounted, 1)], false);

        expect(cancels[0]).toHaveBeenCalledTimes(1);
    });

    it('keeps a drawn thumbnail when it scrolls away and back', async () => {
        const { mounted, renderThumbnail } = render();
        const observer = latestObserver();
        observer.show([itemOf(mounted, 1)], true);
        draws[0]?.resolve(undefined);
        await settle();

        observer.show([itemOf(mounted, 1)], false);
        observer.show([itemOf(mounted, 1)], true);

        expect(firstSrc(mounted)).toBe('blob:thumbnail-1');
        expect(renderThumbnail).toHaveBeenCalledTimes(1);
    });

    it('keeps the old thumbnail during a new build until the new one is ready', async () => {
        const { mounted, renderer, renderThumbnail } = render();
        latestObserver().show([itemOf(mounted, 1)], true);
        draws[0]?.resolve(undefined);
        await settle();

        mounted.rerender(
            <ThumbnailRail
                isDimmed={false}
                onSelect={vi.fn()}
                page={2}
                pageAspect={1.5}
                pages={{ end: 5, start: 1 }}
                renderer={renderer}
                source="/b.pdf"
            />,
        );
        latestObserver().show([itemOf(mounted, 1)], true);

        expect(renderThumbnail).toHaveBeenCalledTimes(2);
        expect(firstSrc(mounted)).toBe('blob:thumbnail-1');

        draws[1]?.resolve(undefined);
        await settle();
        expect(firstSrc(mounted)).toBe('blob:thumbnail-2');
        expect(revoked).toEqual([]);

        itemOf(mounted, 1)
            .querySelector('img')
            ?.dispatchEvent(new Event('load'));
        await settle();
        expect(revoked).toEqual(['blob:thumbnail-1']);
    });

    it('frees every drawing when the rail closes', async () => {
        const { mounted } = render();
        latestObserver().show([itemOf(mounted, 1)], true);
        draws[0]?.resolve(undefined);
        await settle();

        mounted.unmount();
        view = undefined;

        expect(revoked).toEqual(['blob:thumbnail-1']);
    });
});
