import { afterEach, describe, expect, it } from 'vitest';

import {
    type PlanPresence,
    WhenPlanned,
} from '~/components/front/WhenPlanned';

import { mount, type Mounted, settle, textOf } from '../dom';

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
            const container = show(answer.promise);
            expect(textOf(container)).toBe('plan');

            answer.resolve(hasPlan);
            await settle();

            expect(
                container.querySelector('[style*="display: none"]'),
            ).toBeNull();
            expect(textOf(container)).toBe(text);
        },
    );
});
