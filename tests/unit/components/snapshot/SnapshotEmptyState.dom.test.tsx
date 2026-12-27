import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { Locale } from '~/lib/i18n/Locale';

describe('SnapshotEmptyState', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each([
        [
            Locale.English,
            SnapshotStatus.Missing,
            'No PDF yet',
            'This page fills in by itself.',
        ],
        [
            Locale.English,
            SnapshotStatus.Unreachable,
            'No connection',
            'This page reconnects by itself.',
        ],
        [
            Locale.Persian,
            SnapshotStatus.Missing,
            'هنوز PDF نیست',
            'این صفحه خودش پر می‌شود',
        ],
        [
            Locale.Persian,
            SnapshotStatus.Unreachable,
            'ارتباط قطع است',
            'این صفحه خودش دوباره وصل می‌شود',
        ],
    ])(
        'explains in %s why the book is %s and that nothing has to be done',
        (locale, status, title, hint) => {
            view = mount(<SnapshotEmptyState status={status} />, locale);

            expect(textOf(view.container)).toContain(title);
            expect(textOf(view.container)).toContain(hint);
            expect(view.container.querySelector('button, a, code')).toBeNull();
        },
    );

    it('asks the server again at once', async () => {
        const client = await seededSnapshotClient(sampleSnapshot());
        const reload = vi.spyOn(client, 'reload').mockResolvedValue();
        view = mount(
            <WithSnapshot client={client}>
                <SnapshotEmptyState status={SnapshotStatus.Unreachable} />
            </WithSnapshot>,
        );
        const button = view.container.querySelector('button');
        expect(textOf(button)).toBe('Try again');

        click(button);
        await settle();

        expect(reload).toHaveBeenCalledOnce();
    });
});
