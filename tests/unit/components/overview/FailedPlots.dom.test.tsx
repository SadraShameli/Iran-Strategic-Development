import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { click, mount, settle, textOf } from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { OverviewCharts } from '~/components/overview/OverviewCharts';

vi.mock('next/navigation', async () => ({
    ...(await import('~tests/stubs/addressBar')),
    usePathname: () => '/dashboard',
}));
vi.mock('~/components/overview/OverviewPlots', () => {
    throw new Error('replaced by a newer version of the site');
});

it('says once that the charts are missing, asks for them again, and then for a new page', async () => {
    const reload = vi.fn();
    const view = mount(<OverviewCharts snapshot={sampleSnapshot()} />);
    await act(async () => {
        await vi.waitFor(() => {
            expect(
                view.container.querySelectorAll('[role="alert"]'),
            ).toHaveLength(1);
        });
    });
    expect(view.container.querySelector('ol')).toBeNull();
    vi.stubGlobal('location', { reload });

    const button = view.container.querySelector('button');
    expect(textOf(button)).toBe('Try again');
    click(button);
    await settle(10);

    expect(reload).toHaveBeenCalledTimes(1);
    view.unmount();
});
