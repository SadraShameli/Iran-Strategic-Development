import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { BookChecks } from '~/components/overview/BookChecks';
import { Severity } from '~/lib/book/checks/Check';
import { Locale } from '~/lib/i18n/Locale';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const BOOK = sampleSnapshot();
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

function findings(view: Mounted): HTMLTableRowElement[] {
    return [
        ...view.container.querySelectorAll<HTMLTableRowElement>(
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
            <EditingProvider>
                <BookChecks book={BOOK} checks={CHECKS} />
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

    it('explains findings in Persian, with the severity and the place in words', () => {
        view = mount(
            <BookChecks
                book={BOOK}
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
        expect(textOf(finding?.cells[0])).toBe('هشدار');
        expect(textOf(finding)).toContain('فصل ششم، سطر ۱۴');
        expect(textOf(finding)).not.toContain('.md');
    });

    it('pages through many findings without touching the other table', () => {
        goTo('?chapters-page=2');
        view = mount(<BookChecks book={BOOK} checks={manyChecks(24)} />);

        expect(findings(view)).toHaveLength(10);
        click(view.container.querySelector('button[aria-label="Page 3"]'));

        expect(findings(view)).toHaveLength(4);
        expect(globalThis.location.search).toBe(
            '?chapters-page=2&checks-page=3',
        );
    });

    it('finds a quoted name that is typed with its quote marks', () => {
        goTo(`?checks-q=${encodeURIComponent('«فصل نهم»')}`);
        view = mount(
            <BookChecks
                book={BOOK}
                checks={[
                    {
                        code: 'chapter-reference',
                        detail: {
                            values: { number: 9, reference: 'فصل نهم' },
                            variant: 'reference-to-no-chapter',
                        },
                        file: VISION,
                        line: 14,
                        message: 'mentions a chapter that does not exist',
                        severity: Severity.Warning,
                    },
                ]}
            />,
            Locale.Persian,
        );

        expect(findings(view)).toHaveLength(1);
    });

    it('filters by severity, check and file from the address', () => {
        goTo('?checks-is-severity=error');
        view = mount(<BookChecks book={BOOK} checks={CHECKS} />);
        expect(findings(view)).toHaveLength(1);
        view.unmount();

        goTo(`?checks-is-file=${encodeURIComponent(VISION)}`);
        view = mount(<BookChecks book={BOOK} checks={CHECKS} />);
        expect(textOf(findings(view)[0])).toContain('«فصل هفتم»');
        view.unmount();

        goTo('?checks-is-name=gone');
        view = mount(<BookChecks book={BOOK} checks={CHECKS} />);
        expect(findings(view)).toHaveLength(2);
    });

    it('sorts places by line number, not by digit', () => {
        goTo('?checks-sort=file');
        view = mount(
            <BookChecks book={BOOK} checks={manyChecks(10).toReversed()} />,
        );

        expect(textOf(findings(view)[0])).toContain('line 1');
        expect(textOf(findings(view)[9])).toContain('line 10');
        expect(textOf(findings(view)[1])).toContain('line 2');
    });

    it('confirms a clean manuscript', () => {
        view = mount(<BookChecks book={BOOK} checks={[]} />);

        expect(textOf(view.container)).toContain('No findings');
        expect(findings(view)).toHaveLength(0);
    });
});
