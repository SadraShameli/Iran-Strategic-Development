import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { ResearchGroups } from '~/components/research/ResearchMarkdown';
import { layoutResearchDocument } from '~/lib/book/research/researchLayout';
import { lineAnchor } from '~/lib/book/research/researchLocation';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

const BODY = [
    '## سنت باغچه‌ای',
    '',
    'متن با [منبع](https://example.com/report) و [پیوند بد](javascript:alert(1)) و <b>برچسب</b>.',
    '',
    '- بند یک',
    '- بند دو',
    '',
    '| ستون | مقدار |',
    '|---|---|',
    '| باغچه | ۱ |',
    '',
    '> نقل باغچه',
    '',
    '```',
    'کد',
    '```',
    '',
    '---',
    '',
].join('\n');

const groups = layoutResearchDocument(BODY, 9).chunks.flatMap(
    (chunk) => chunk.groups,
);

function word(query: string): null | RegExp {
    return (
        PersianPattern.compile(query, MatchMode.Substring)?.toRegExp() ?? null
    );
}

describe('ResearchGroups', () => {
    let view: Mounted | undefined;

    function render(
        highlight: null | RegExp = null,
        target: null | number = null,
    ): void {
        const element = (
            <ResearchGroups
                groups={groups}
                highlight={highlight}
                target={target}
            />
        );
        if (view) view.rerender(element);
        else view = mount(element);
    }

    function show(...lines: string[]): void {
        view = mount(
            <ResearchGroups
                groups={layoutResearchDocument(
                    lines.join('\n'),
                    1,
                ).chunks.flatMap((chunk) => chunk.groups)}
                highlight={null}
                target={null}
            />,
        );
    }

    afterEach(() => {
        vi.restoreAllMocks();
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    it('renders headings, lists, tables, quotes, code and breaks with line anchors', () => {
        render();

        expect(textOf(document.querySelector('h4'))).toBe('سنت باغچه‌ای');
        expect(document.querySelector('h4')?.id).toBe(lineAnchor(9));
        expect(document.querySelectorAll('ul > li')).toHaveLength(2);
        expect(textOf(document.querySelector('th'))).toBe('ستون');
        expect(textOf(document.querySelector('tbody td'))).toBe('باغچه');
        expect(textOf(document.querySelector('blockquote'))).toBe('نقل باغچه');
        expect(textOf(document.querySelector('pre code'))).toBe('کد');
        expect(document.querySelector('hr')).not.toBeNull();
        expect(document.querySelector(`#${lineAnchor(18)}`)?.tagName).toBe(
            'TR',
        );
    });

    it('opens safe links in a new tab without a referrer and drops unsafe ones', () => {
        render();
        const links = [...document.querySelectorAll('a')];

        expect(links).toHaveLength(1);
        expect(links[0]?.getAttribute('href')).toBe(
            'https://example.com/report',
        );
        expect(links[0]?.getAttribute('target')).toBe('_blank');
        expect(links[0]?.getAttribute('rel')).toBe('noreferrer noopener');
        expect(textOf(document.body)).toContain('پیوند بد');
    });

    it('never turns archive text into HTML', () => {
        render();

        expect(document.querySelector('b')).toBeNull();
        expect(textOf(document.querySelector('p'))).toContain('<b>برچسب</b>');
    });

    it('keeps each heading registered once across re-renders', () => {
        const onHeading = vi.fn();
        view = mount(
            <ResearchGroups
                groups={groups}
                highlight={null}
                onHeading={onHeading}
                target={null}
            />,
        );
        view.rerender(
            <ResearchGroups
                groups={groups}
                highlight={null}
                onHeading={onHeading}
                target={18}
            />,
        );

        expect(onHeading).toHaveBeenCalledTimes(1);
        expect(onHeading).toHaveBeenCalledWith(0, document.querySelector('h4'));
    });

    it('marks every match of the search and rings the target line', () => {
        const highlight =
            PersianPattern.compile('باغچه', MatchMode.Substring)?.toRegExp() ??
            null;
        render(highlight, 18);

        expect(
            [...document.querySelectorAll('mark')].map(
                (mark) => mark.textContent,
            ),
        ).toEqual(['باغچه', 'باغچه', 'باغچه']);
        expect(
            [...document.querySelectorAll('[data-opened]')].map(
                (element) => element.id,
            ),
        ).toEqual([lineAnchor(18)]);
    });

    it('draws a new mark when the search changes', () => {
        render(word('باغ'), null);
        document.querySelector('mark')?.setAttribute('data-current', '');

        render(word('باغچه'), null);

        expect(document.querySelector('mark')).not.toBeNull();
        expect(document.querySelector('mark[data-current]')).toBeNull();
    });

    it('opens the heading row of a table, not the whole table', () => {
        render(null, 16);

        const opened = document.querySelector('[data-opened]');
        expect(opened?.id).toBe(lineAnchor(16));
        expect(opened?.closest('thead')).not.toBeNull();
        expect(opened?.tagName).toBe('TR');
    });

    it('keeps list numbers and writes them in Persian digits in Persian text', () => {
        show(
            '1. باغ',
            '',
            'توضیح',
            '',
            '2. خاک',
            '',
            'Now the plan',
            '',
            '3. soil',
        );

        expect(
            [...document.querySelectorAll('ol')].map((list) => [
                list.dir,
                list.querySelector('li')?.value,
                list.classList.contains('list-[persian]'),
            ]),
        ).toEqual([
            ['rtl', 1, true],
            ['rtl', 2, true],
            ['ltr', 3, false],
        ]);
    });

    it('gives a block its own direction and a line in another direction too', () => {
        show(
            '= WATER_THE_ROSES',
            '',
            'این متن فارسی درباره باغ مشترک محله است\\',
            'Only the garden plan.',
        );

        expect(
            [...document.querySelectorAll('p')].map((block) => block.dir),
        ).toEqual(['ltr', 'rtl']);
        expect(textOf(document.querySelector('bdi[dir="ltr"]'))).toBe(
            'Only the garden plan.',
        );
    });

    it('says in the language of the interface that a picture is missing', () => {
        show('![باغ محله](media/a.jpg)', '', '![https://example.com/a](b.jpg)');

        const [first, second] = document.querySelectorAll(
            '[data-slot="missing-picture"]',
        );
        expect(textOf(first)).toBe('Picture not available: باغ محله');
        expect(first?.getAttribute('dir')).toBe('ltr');
        expect(textOf(second)).toBe('Picture not available');
    });

    it('lets the keyboard reach a table only when columns are out of view', () => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                readonly disconnect = vi.fn();
                constructor(private readonly update: () => void) {}
                observe(): void {
                    this.update();
                }
            },
        );
        const width = vi
            .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
            .mockReturnValue(300);
        vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(
            900,
        );
        render();

        const box = document.querySelector<HTMLElement>(
            '[role="region"][aria-label="Table"]',
        );
        expect(box?.tabIndex).toBe(0);
        expect(textOf(document.body)).toContain(
            'Scroll sideways to see every column',
        );

        view?.unmount();
        view = undefined;
        width.mockReturnValue(900);
        vi.stubGlobal('ResizeObserver', undefined);
        render();

        expect(document.querySelector('[role="region"]')).toBeNull();
    });
});
