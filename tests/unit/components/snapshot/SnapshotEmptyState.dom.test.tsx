import { afterEach, describe, expect, it } from 'vitest';

import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted, textOf } from '../dom';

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
});
