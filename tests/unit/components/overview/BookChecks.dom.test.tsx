import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { BookChecks } from '~/components/overview/BookChecks';
import { Severity } from '~/lib/book/checks/Check';
import { Locale } from '~/lib/i18n/Locale';

import { goTo } from '../../../stubs/addressBar';
import { click, mount, type Mounted, textOf } from '../dom';

vi.mock('next/navigation', async () => import('../../../stubs/addressBar'));

const VISION = 'content/book/part-2/vision.md';
const CHECKS = [
    {
        code: 'chapter-reference',
        file: VISION,
        line: 14,
        message: 'mentions «فصل هفتم», which is now «برداشت محصول»',
        severity: Severity.Warning,
    },
    {
        code: 'manifest-files-exist',
        file: 'content/book/book.yml',
        message: 'part-3/missing.md does not exist',
        severity: Severity.Error,
    },
];

function findings(view: Mounted): HTMLElement[] {
    return [
        ...view.container.querySelectorAll<HTMLElement>(
            ':scope [data-severity]',
        ),
    ];
}

function manyChecks(count: number) {
    return Array.from({ length: count }, (_, index) => ({
        code: 'chapter-reference',
        file: VISION,
        line: index + 1,
        message: 'mentions a chapter',
        severity: Severity.Warning,
    }));
}

describe('BookChecks', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('lists findings with errors first, each linking to the editor at its line', () => {
        view = mount(
            <EditingProvider isEnabled>
                <BookChecks checks={CHECKS} />
            </EditingProvider>,
        );
        const [error, warning] = findings(view);

        expect(error?.dataset.severity).toBe(Severity.Error);
        expect(textOf(warning)).toContain('«فصل هفتم»');
        expect(warning?.querySelector('a')?.getAttribute('href')).toBe(
            `/edit?file=${encodeURIComponent(VISION)}&line=14`,
        );
        expect(error?.querySelector('a')?.getAttribute('href')).toBe(
            `/edit?file=${encodeURIComponent('content/book/book.yml')}`,
        );
    });

    it('shows plain locations outside the live preview', () => {
        view = mount(<BookChecks checks={CHECKS} />);

        expect(view.container.querySelector('a')).toBeNull();
        expect(textOf(view.container)).toContain(`${VISION}:14`);
    });

    it('explains findings in Persian and keeps the location left to right', () => {
        view = mount(
            <BookChecks
                checks={[
                    {
                        code: 'chapter-reference',
                        detail: {
                            values: { number: 9, reference: 'فصل نهم' },
                            variant: 'reference-to-no-chapter',
                        },
                        file: VISION,
                        line: 14,
                        message:
                            'mentions «فصل نهم», but the book has no chapter 9',
                        severity: Severity.Warning,
                    },
                ]}
            />,
            Locale.Persian,
        );
        const [finding] = findings(view);

        expect(textOf(finding)).toContain('کتاب فصل ۹ ندارد');
        expect(textOf(finding)).toContain('اشاره به فصل');
        expect(finding?.querySelector('[aria-label="هشدار"]')).not.toBeNull();
        expect(textOf(finding?.querySelector('[dir="ltr"]'))).toBe(
            `${VISION}:14`,
        );
    });

    it('pages through many findings without touching the other table', () => {
        goTo('?chapters-page=2');
        view = mount(<BookChecks checks={manyChecks(24)} />);

        expect(findings(view)).toHaveLength(10);
        click(view.container.querySelector('button[aria-label="Page 3"]'));

        expect(findings(view)).toHaveLength(4);
        expect(globalThis.location.search).toBe(
            '?chapters-page=2&checks-page=3',
        );
    });

    it('filters by severity, check and file from the address', () => {
        goTo('?checks-is-severity=error');
        view = mount(<BookChecks checks={CHECKS} />);
        expect(findings(view)).toHaveLength(1);
        view.unmount();

        goTo(`?checks-is-file=${encodeURIComponent(VISION)}`);
        view = mount(<BookChecks checks={CHECKS} />);
        expect(textOf(findings(view)[0])).toContain('«فصل هفتم»');
        view.unmount();

        goTo('?checks-is-name=gone');
        view = mount(<BookChecks checks={CHECKS} />);
        expect(findings(view)).toHaveLength(2);
    });

    it('sorts locations by line number, not by digit', () => {
        goTo('?checks-sort=file');
        view = mount(<BookChecks checks={manyChecks(10).toReversed()} />);

        expect(textOf(findings(view)[0])).toContain(`${VISION}:1`);
        expect(textOf(findings(view)[9])).toContain(`${VISION}:10`);
        expect(textOf(findings(view)[1])).toContain(`${VISION}:2`);
    });

    it('confirms a clean manuscript', () => {
        view = mount(<BookChecks checks={[]} />);

        expect(textOf(view.container)).toContain('No findings');
        expect(findings(view)).toHaveLength(0);
    });
});
