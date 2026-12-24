import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    lineAnchor,
    ResearchGroups,
} from '~/components/research/ResearchMarkdown';
import { layoutResearchDocument } from '~/lib/book/research/researchLayout';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

import { mount, type Mounted, textOf } from '../dom';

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

describe('ResearchGroups', () => {
    let view: Mounted | undefined;

    function render(
        highlight: null | RegExp = null,
        target: null | number = null,
    ): void {
        view = mount(
            <ResearchGroups
                groups={groups}
                highlight={highlight}
                target={target}
            />,
        );
    }

    afterEach(() => {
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
            document.querySelector(`#${lineAnchor(18)}`)?.className,
        ).toContain('ring-2');
        expect(
            document.querySelector(`#${lineAnchor(13)}`)?.className ?? '',
        ).not.toContain('ring-2');
    });
});
