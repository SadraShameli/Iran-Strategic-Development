import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import type { ResearchDocumentView } from '~/components/research/ResearchDocumentView';
import type * as LazyPartModule from '~/lib/request/LazyPart';

import { documentView } from '~/components/research/documentView';
import { ResearchReader } from '~/components/research/ResearchReader';
import { ResearchView } from '~/components/research/ResearchView';

import { sampleDocument, sampleIndex } from './researchSample';

const code = vi.hoisted(() => ({
    answer: Promise.withResolvers<unknown>(),
    asked: 0,
}));

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));
vi.mock('~/lib/request/LazyPart', async (original) => {
    const actual = await original<typeof LazyPartModule>();
    return {
        ...actual,
        LazyPart: class extends actual.LazyPart<unknown> {
            constructor() {
                super(() => {
                    code.asked += 1;
                    return code.answer.promise;
                });
            }
        },
    };
});

const Text: typeof ResearchDocumentView = ({ document: { title } }) => (
    <h2>{title}</h2>
);

describe('the code of the reader', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        code.answer = Promise.withResolvers();
        code.asked = 0;
        vi.stubGlobal('fetch', async (url: string) =>
            Response.json(
                url.includes('/index') ? sampleIndex() : sampleDocument(),
            ),
        );
    });

    afterEach(async () => {
        view?.unmount();
        view = undefined;
        code.answer.reject(new Error('nobody waits any more'));
        await documentView.load();
        goTo('');
        vi.unstubAllGlobals();
    });

    function openReader(): void {
        view = mount(
            <ResearchReader
                back={{ href: '/research', label: 'All documents' }}
                entry={null}
                highlight={null}
                id="countries/finland"
                isTocBeside
                neighbours={null}
                onNavigate={vi.fn()}
                onSearchClear={vi.fn()}
                target={{ heading: null, line: null }}
            />,
        );
    }

    it('says when it cannot be fetched, with a way back and a reload', async () => {
        const reload = vi.fn();
        openReader();
        await act(async () => {
            code.answer.reject(new Error('replaced by a newer version'));
            await documentView.load();
        });
        await settle();

        const alert = view?.container.querySelector('[role="alert"]');
        expect(alert).not.toBeNull();
        expect(alert?.querySelector('a')?.getAttribute('href')).toBe(
            '/research',
        );
        vi.stubGlobal('location', { reload });
        const button = alert?.querySelector('button') ?? null;
        expect(textOf(button)).toBe('Try again');
        code.answer = Promise.withResolvers();
        code.answer.reject(new Error('replaced by a newer version'));
        click(button);
        await settle(10);
        expect(code.asked).toBe(2);
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('comes along when a person points at the list, once', async () => {
        vi.stubGlobal('requestIdleCallback', vi.fn());
        vi.stubGlobal('cancelIdleCallback', vi.fn());
        view = mount(<ResearchView />);
        await settle();
        expect(code.asked).toBe(0);

        for (let move = 0; move < 2; move += 1) {
            act(() => {
                view?.container
                    .querySelector(':scope tbody a')
                    ?.dispatchEvent(
                        new PointerEvent('pointerover', { bubbles: true }),
                    );
            });
        }

        expect(code.asked).toBe(1);
    });

    it('is asked for together with the text, behind the same placeholder', async () => {
        openReader();
        expect(code.asked).toBe(1);
        await settle(10);
        expect(
            view?.container.querySelector('[aria-busy="true"]'),
        ).not.toBeNull();

        await act(async () => {
            code.answer.resolve(Text);
            await documentView.load();
        });

        expect(textOf(view?.container.querySelector('h2'))).toBe('فنلاند');
    });
});
