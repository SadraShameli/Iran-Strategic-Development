import { act } from 'react';
import { expect, it, vi } from 'vitest';

import { OverviewCharts } from '~/components/overview/OverviewCharts';

import { click, mount, textOf } from '../dom';
import { sampleSnapshot } from '../fixtures';

vi.mock('next/navigation', async () => ({
    ...(await import('../../../stubs/addressBar')),
    usePathname: () => '/dashboard',
}));
vi.mock('~/components/overview/OverviewPlots', () => {
    throw new Error('replaced by a newer version of the site');
});

it('says once that the charts are missing and reloads the page when asked', async () => {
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

    expect(reload).toHaveBeenCalledTimes(1);
    view.unmount();
});
