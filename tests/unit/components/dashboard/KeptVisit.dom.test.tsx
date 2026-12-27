import { Activity, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { KeptVisit } from '~/components/dashboard/KeptVisit';
import { Button } from '~/components/ui/button';

const visit = vi.hoisted(() => ({ bfcacheId: 'first' }));

vi.mock('next/navigation', () => ({ useRouter: () => visit }));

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
            <KeptVisit>
                <Counter />
            </KeptVisit>
        </Activity>
    );
}

describe('a page the reader goes back to', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        visit.bfcacheId = 'first';
    });

    async function leaveAndReturn(bfcacheId: string): Promise<string> {
        view = mount(<Page isOpen />);
        const button = () => view?.container.querySelector('button') ?? null;
        click(button());
        view.rerender(<Page isOpen={false} />);
        await settle();
        visit.bfcacheId = bfcacheId;
        view.rerender(<Page isOpen />);
        await settle();
        return textOf(button());
    }

    it('is as it was left', async () => {
        await expect(leaveAndReturn('first')).resolves.toBe('1');
    });

    it('starts again on a new visit', async () => {
        await expect(leaveAndReturn('second')).resolves.toBe('0');
    });
});
