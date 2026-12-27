import { Activity, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { FreshVisit } from '~/components/dashboard/FreshVisit';
import { Button } from '~/components/ui/button';

function Counter() {
    const [count, setCount] = useState(0);
    return (
        <Button
            onClick={() => {
                setCount(count + 1);
            }}
        >
            {count}
        </Button>
    );
}

function Page({ isOpen }: Readonly<{ isOpen: boolean }>) {
    return (
        <Activity mode={isOpen ? 'visible' : 'hidden'}>
            <FreshVisit>
                <Counter />
            </FreshVisit>
        </Activity>
    );
}

describe('a page the reader comes back to', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('keeps its state while it is open and starts again after a visit elsewhere', async () => {
        view = mount(<Page isOpen />);
        const button = () => view?.container.querySelector('button') ?? null;
        click(button());
        view.rerender(<Page isOpen />);
        expect(textOf(button())).toBe('1');

        view.rerender(<Page isOpen={false} />);
        await settle();
        view.rerender(<Page isOpen />);
        await settle();

        expect(textOf(button())).toBe('0');
    });
});
