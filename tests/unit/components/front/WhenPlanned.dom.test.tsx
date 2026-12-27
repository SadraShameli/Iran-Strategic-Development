import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { type PlanPresence, WhenPlanned } from '~/components/front/WhenPlanned';

describe('a way to the plan', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    const show = (hasPlan: PlanPresence) => {
        view = mount(<WhenPlanned hasPlan={hasPlan}>plan</WhenPlanned>);
        return view.container;
    };

    it('follows a known answer at once', () => {
        expect(textOf(show(true))).toBe('plan');
        view?.unmount();
        expect(textOf(show(false))).toBe('');
    });

    it.each([
        [true, 'plan'],
        [false, ''],
    ])(
        'is there until the answer comes, and then follows it: %s',
        async (hasPlan, text) => {
            const answer = Promise.withResolvers<boolean>();
            await act(async () => {
                show(answer.promise);
                await Promise.resolve();
            });
            expect(textOf(view?.container)).toBe('plan');

            answer.resolve(hasPlan);

            await vi.waitFor(async () => {
                await settle();
                expect(textOf(view?.container)).toBe(text);
            });
        },
    );
});
