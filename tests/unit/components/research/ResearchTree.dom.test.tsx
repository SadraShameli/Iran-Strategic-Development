import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResearchIndex } from '~/lib/book/research/researchIndex';

import {
    ResearchTree,
    VIRTUALIZE_AFTER,
} from '~/components/research/ResearchTree';
import { LoadStatus } from '~/hooks/useResearchJson';
import { DocumentKind } from '~/lib/book/corpus/enums';

import { click, focus, mount, type Mounted, press, textOf, type } from '../dom';
import { sampleIndex } from './researchSample';

const index = sampleIndex();

const longIndex: ResearchIndex = {
    kinds: [
        {
            documents: Array.from(
                { length: VIRTUALIZE_AFTER * 5 },
                (_, number) => ({
                    file: `clusters/c${String(number)}.md`,
                    id: `clusters/c${String(number)}`,
                    kind: DocumentKind.Cluster,
                    parts: [],
                    title: `خوشه ${String(number)}`,
                    words: number,
                }),
            ),
            kind: DocumentKind.Cluster,
            label: 'Clusters',
        },
    ],
};

function documentLinks(): HTMLAnchorElement[] {
    return [
        ...document.querySelectorAll<HTMLAnchorElement>(
            'a[href^="/research?doc="]',
        ),
    ];
}

function kindButton(label: string): HTMLElement | null {
    return (
        [...document.querySelectorAll<HTMLElement>('button')].find((button) =>
            textOf(button).startsWith(label),
        ) ?? null
    );
}

function stops(): HTMLAnchorElement[] {
    return documentLinks().filter((link) => link.tabIndex === 0);
}

describe('ResearchTree', () => {
    let view: Mounted | undefined;

    function render(
        props: Partial<Parameters<typeof ResearchTree>[0]> = {},
    ): void {
        view = mount(
            <ResearchTree
                index={index}
                isSignedOut={false}
                onRetry={vi.fn()}
                selectedId={null}
                status={LoadStatus.Ready}
                {...props}
            />,
        );
    }

    beforeEach(() => {
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
            448,
        );
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
            300,
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    it('lists every kind with a count taken from the index, collapsed until opened', () => {
        render();

        expect(textOf(document.body)).toContain('2 documents in 2 kinds');
        expect(textOf(kindButton('RC dossiers'))).toBe('RC dossiers1');
        expect(documentLinks()).toHaveLength(0);

        click(kindButton('Country studies'));

        expect(
            documentLinks().map((link) => link.getAttribute('href')),
        ).toEqual(['/research?doc=countries/finland']);
    });

    it('opens the kind of the selected document and marks it', () => {
        render({ selectedId: 'rc/p16-rc02' });

        const [link] = documentLinks();
        expect(link?.getAttribute('aria-current')).toBe('page');
        expect(textOf(link)).toContain('P16-RC02');
    });

    it('filters by title across spellings and says when nothing matches', () => {
        render();
        const filter = document.querySelector<HTMLInputElement>(
            'input[aria-label="Filter documents"]',
        );

        type(filter, 'فنلاند');

        expect(textOf(document.body)).toContain('1 of 2 documents');
        expect(documentLinks().map((link) => textOf(link))).toEqual([
            'فنلاند20',
        ]);

        type(filter, 'ژاپن');

        expect(textOf(document.body)).toContain('No document matches');
    });

    it('renders only a window of a very long kind', () => {
        render({ index: longIndex, selectedId: 'clusters/c3' });

        expect(documentLinks().length).toBeGreaterThan(0);
        expect(documentLinks().length).toBeLessThan(VIRTUALIZE_AFTER);
    });

    it('lets the keyboard reach every document of a very long kind', async () => {
        Element.prototype.scrollTo = function (
            this: Element,
            options?: number | ScrollToOptions,
        ): void {
            if (typeof options !== 'object' || options.top === undefined) {
                return;
            }

            this.scrollTop = options.top;
            this.dispatchEvent(new Event('scroll'));
        };
        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(
            VIRTUALIZE_AFTER * 5 * 36,
        );
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
            448,
        );
        render({ index: longIndex, selectedId: 'clusters/c0' });

        expect(stops()).toHaveLength(1);
        focus(stops()[0]);
        press(document.activeElement, 'End');
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, 50);
            });
        });

        expect(globalThis.document.activeElement?.getAttribute('href')).toBe(
            `/research?doc=clusters/c${String(VIRTUALIZE_AFTER * 5 - 1)}`,
        );
    });

    it('shows loading, missing and failed states', () => {
        const onRetry = vi.fn();
        render({ index: null, status: LoadStatus.Loading });
        expect(
            document.querySelector('[aria-label="Loading the archive"]'),
        ).not.toBeNull();
        view?.unmount();

        render({ index: null, status: LoadStatus.Missing });
        expect(textOf(document.body)).toContain(
            'The archive is not imported yet',
        );
        view?.unmount();

        render({ index: null, onRetry, status: LoadStatus.Failed });
        click(kindButton('Try again'));
        expect(onRetry).toHaveBeenCalledTimes(1);
    });
});
