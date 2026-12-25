import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ShownPlan } from '~/lib/front/frontPlan';

import { ContactForm } from '~/components/contact/ContactForm';
import { Cycles } from '~/components/front/Cycles';
import { FrontHeader } from '~/components/front/FrontHeader';
import { Hero } from '~/components/front/Hero';
import { PlanParts } from '~/components/front/PlanParts';
import { StoryProvider, useStory } from '~/components/front/StoryProvider';
import { type StoryState } from '~/components/front/StoryState';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '../dom';

vi.mock('~/lib/access/authClient', () => ({
    authClient: { getSession: () => Promise.resolve({ data: null }) },
}));

const PLAN: ShownPlan = {
    looseChapters: [],
    parts: ['خاک و آب', 'برداشت محصول'].map((text) => ({
        chapters: [
            { isWritten: true, title: { locale: Locale.Persian, text } },
        ],
        title: { locale: Locale.Persian, text },
    })),
};

describe('the public pages', () => {
    let view: Mounted | undefined;
    const story: { current: null | StoryState } = { current: null };

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    function Held({ children }: Readonly<{ children?: React.ReactNode }>) {
        const held = useStory();
        return (
            <span
                ref={() => {
                    story.current = held;
                }}
            >
                {children}
            </span>
        );
    }

    function inStory(children?: React.ReactNode) {
        return (
            <StoryProvider>
                <Held>{children}</Held>
            </StoryProvider>
        );
    }

    it.each([false, true])(
        'has no way to a plan that is not there (front page: %s)',
        async (hasStory) => {
            view = mount(
                inStory(
                    <>
                        <FrontHeader
                            contentId="content"
                            hasPlan={false}
                            hasStory={hasStory}
                        />
                        {hasStory ? <Hero hasPlan={false} /> : null}
                    </>,
                ),
            );
            press(
                view.container.querySelector('button[aria-label="Menu"]'),
                'Enter',
            );
            await settle();

            const targets = [...document.body.querySelectorAll('a')].map(
                (link) => link.getAttribute('href'),
            );
            expect(targets.filter((href) => href?.endsWith('#plan'))).toEqual(
                [],
            );
            expect(
                targets.filter((href) => href?.endsWith('#horizons')),
            ).toHaveLength(2);
            expect(
                view.container.querySelector('[data-for="plan"]'),
            ).toBeNull();
        },
    );

    it.each([Locale.English, Locale.Persian])(
        'names the way home in %s with the words it shows',
        (locale) => {
            view = mount(inStory(<FrontHeader contentId="content" />), locale);
            const home = view.container.querySelector('a[href="/"]');
            const site = textIn(locale, 'common.site');

            expect(home?.hasAttribute('aria-label')).toBe(false);
            expect(textOf(home)).toContain(site('name'));
        },
    );

    it('lights the layer of the open part again after a visit elsewhere', () => {
        view = mount(inStory(<PlanParts plan={PLAN} />));
        click(view.container.querySelectorAll(':scope h3 button').item(1));
        expect(story.current?.current.layer).toBe(1);

        view.rerender(inStory());
        view.rerender(inStory(<PlanParts plan={PLAN} />));

        const open = view.container.querySelectorAll<HTMLElement>(
            '[data-slot="accordion-item"]',
        );
        expect(open.item(0).dataset.state).toBe('open');
        expect(story.current?.current.layer).toBe(0);
    });

    it('lights the open part only, and nothing when all are closed', () => {
        view = mount(inStory(<PlanParts plan={PLAN} />));
        const [first, second] =
            view.container.querySelectorAll(':scope h3 button');
        act(() => {
            second?.dispatchEvent(
                new PointerEvent('pointerover', { bubbles: true }),
            );
        });
        expect(story.current?.current.layer).toBe(0);

        click(first ?? null);
        expect(story.current?.current.layer).toBeNull();
    });

    it('starts the cycle at its first step after a visit elsewhere', () => {
        view = mount(inStory());
        act(() => {
            story.current?.update({ turn: 3 });
        });

        view.rerender(inStory(<Cycles />));

        expect(
            [
                ...view.container.querySelectorAll(
                    ':scope [data-state="active"] ol li > *',
                ),
            ].findIndex((step) => step.hasAttribute('aria-current')),
        ).toBe(0);
    });

    it('puts the focus in the form when the reader writes again', async () => {
        view = mount(<ContactForm />);
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve(Response.json({}))),
        );
        const { container } = view;
        const field = (name: string) =>
            container.querySelector<HTMLInputElement | HTMLTextAreaElement>(
                `[name="${CSS.escape(name)}"]`,
            );
        expect(document.activeElement).toBe(document.body);
        type(field('name'), 'مینا');
        type(field('email'), 'mina@example.org');
        type(field('message'), 'چه گیاهی برای بالکن خوب است؟');
        click(container.querySelector('button[type="submit"]'));
        await vi.waitFor(() => {
            expect(textOf(container)).toContain('Write another message');
        });

        click(container.querySelector('button'));

        expect(document.activeElement).toBe(field('name'));
    });
});
