import { afterEach, describe, expect, it } from 'vitest';
import { shownIn } from '~tests/stubs/shownIn';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';
import { failedSnapshot } from '~tests/unit/components/fixtures';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { BuildDiagnostics } from '~/components/overview/BuildDiagnostics';
import { Severity } from '~/lib/book/checks/Check';
import { Locale } from '~/lib/i18n/Locale';

const BOOK = failedSnapshot();

describe('BuildDiagnostics', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('says that the shown book is still good, even without reasons', () => {
        view = mount(
            <BuildDiagnostics
                book={BOOK}
                build={{ ...failedSnapshot().build, diagnostics: [] }}
                hasVersion
            />,
        );

        expect(textOf(view.container)).toContain(
            'The book still shows the last good version.',
        );
        expect(textOf(view.container)).not.toContain('This is what went wrong');
        expect(
            view.container.querySelector(':scope [data-severity]'),
        ).toBeNull();
    });

    it('offers to try again and links a problem to its line for a member', () => {
        view = mount(
            <EditingProvider>
                <BuildDiagnostics
                    book={BOOK}
                    build={failedSnapshot().build}
                    hasVersion
                />
            </EditingProvider>,
        );

        expect(textOf(view.container.querySelector('button'))).toBe(
            'Try again',
        );
        expect(view.container.querySelector('a')?.getAttribute('href')).toBe(
            `/edit?file=${encodeURIComponent('content/book/part-2/vision.md')}&line=12`,
        );
    });

    it('lists every problem of a failed build with its location, errors first', () => {
        const build = failedSnapshot().build;
        view = mount(
            <BuildDiagnostics
                book={shownIn(Locale.English, BOOK)}
                build={{
                    ...build,
                    diagnostics: build.diagnostics.toReversed(),
                }}
                hasVersion
            />,
        );
        const items = [
            ...view.container.querySelectorAll<HTMLElement>(
                ':scope [data-severity]',
            ),
        ];

        expect(textOf(view.container)).toContain('This is what went wrong:');
        expect(items.every((item) => item.dataset.slot === 'item')).toBe(true);
        expect(items.map((item) => item.dataset.severity)).toEqual([
            Severity.Error,
            Severity.Warning,
        ]);
        expect(textOf(items[0])).toContain('Chapter 6, line 12');
        expect(textOf(items[0])).toContain(
            'The PDF cannot be made because of the text in this place.',
        );
        expect(textOf(items[1])).toContain(
            'The place in the book is not known',
        );
        expect(textOf(view.container)).not.toContain('unknown variable');
        expect(textOf(view.container)).not.toContain('font fallback');
    });

    it.each([
        [
            Locale.English,
            'Chapter 6, line 12',
            'The PDF cannot be made because of the text in this place.',
            'Details',
        ],
        [
            Locale.Persian,
            'فصل ششم، سطر ۱۲',
            'به خاطر متن این قسمت، PDF ساخته نمی‌شود.',
            'جزئیات',
        ],
        [
            Locale.Dutch,
            'Hoofdstuk 6, regel 12',
            'Door de tekst op deze plek kan de PDF niet worden gemaakt.',
            'Details',
        ],
    ])(
        'tells a problem of the typesetter in %s and keeps its own words under the details',
        (locale, place, text, details) => {
            view = mount(
                <BuildDiagnostics
                    book={shownIn(locale, BOOK)}
                    build={failedSnapshot().build}
                    hasVersion
                />,
                locale,
            );
            const item = view.container.querySelector(
                ':scope [data-severity="error"]',
            );
            const button = item?.querySelector('button') ?? null;

            expect(textOf(item)).toContain(place);
            expect(textOf(item)).toContain(text);
            expect(textOf(item)).not.toContain('unknown variable');
            expect(textOf(button)).toBe(details);
            click(button);
            expect(textOf(item?.querySelector('[dir="ltr"]') ?? null)).toBe(
                'content/book/part-2/vision.md:12:5 unknown variable: chapter',
            );
        },
    );

    it('does not guess where a problem without a place in the book is', () => {
        view = mount(
            <BuildDiagnostics
                book={BOOK}
                build={{
                    ...failedSnapshot().build,
                    diagnostics: [
                        {
                            column: 4,
                            file: 'typst/book.typ',
                            line: 3,
                            message: 'boom',
                            severity: Severity.Error,
                        },
                    ],
                }}
                hasVersion
            />,
        );

        expect(textOf(view.container)).toContain(
            'the place in the book is not known',
        );
        expect(textOf(view.container)).not.toContain('typst');
    });

    it('promises no earlier version when there never was one', () => {
        view = mount(
            <BuildDiagnostics
                book={BOOK}
                build={failedSnapshot().build}
                hasVersion={false}
            />,
        );

        expect(textOf(view.container)).toContain(
            'There is no earlier version to show yet.',
        );
        expect(textOf(view.container)).not.toContain('last good version');
    });
});
