import { afterEach, describe, expect, it } from 'vitest';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { BuildDiagnostics } from '~/components/overview/BuildDiagnostics';
import { Severity } from '~/lib/book/checks/Check';
import { BuildState } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted, textOf } from '../dom';
import { failedSnapshot } from '../fixtures';

describe('BuildDiagnostics', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('says that the shown book is still good, even without reasons', () => {
        view = mount(
            <BuildDiagnostics
                build={{ ...failedSnapshot().build, diagnostics: [] }}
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
            <EditingProvider isEnabled>
                <BuildDiagnostics build={failedSnapshot().build} />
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
                build={{
                    ...build,
                    diagnostics: build.diagnostics.toReversed(),
                }}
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
        expect(textOf(items[0])).toContain(
            'content/book/part-2/vision.md:12:5',
        );
        expect(textOf(items[0])).toContain('unknown variable: chapter');
        expect(textOf(items[1])).toContain('font fallback used for ←');
    });

    it('keeps Typst messages left to right inside a Persian page', () => {
        view = mount(
            <BuildDiagnostics
                build={{
                    diagnostics: [
                        {
                            message: 'unknown font «وزیر»',
                            severity: Severity.Warning,
                        },
                    ],
                    durationMs: 70,
                    finishedAt: '2026-10-10T08:00:00.000Z',
                    state: BuildState.Failed,
                }}
            />,
            Locale.Persian,
        );

        expect(
            view.container.querySelector(':scope [aria-label="هشدار"]'),
        ).not.toBeNull();
        expect(
            textOf(
                view.container.querySelector(
                    ':scope [data-severity] [dir="ltr"]',
                ),
            ),
        ).toBe('unknown font «وزیر»');
        expect(textOf(view.container)).toContain(
            'صفحه کتاب همچنان آخرین نسخه سالم را نشان می‌دهد. مشکل این است:',
        );
    });
});
