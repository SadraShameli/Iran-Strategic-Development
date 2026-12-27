import { describe, expect, it } from 'vitest';
import {
    failedSnapshot,
    newInstallation,
    sampleSnapshot,
} from '~tests/unit/components/fixtures';

import {
    type BuildDescription,
    BuildTone,
    describeBuild,
} from '~/components/dashboard/buildStatus';
import {
    INITIAL_SNAPSHOT_STATE,
    SnapshotStatus,
} from '~/components/snapshot/SnapshotClient';
import { leftToRight } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { textIn } from '~/lib/i18n/textIn';

const NOW = Date.parse('2026-10-10T08:00:12.000Z');

function describeIn(
    locale: Locale,
    state: Partial<Parameters<typeof describeBuild>[0]>,
): BuildDescription {
    return describeBuild(
        { ...INITIAL_SNAPSHOT_STATE, ...state },
        NOW,
        textIn(locale, 'dashboard'),
        new LocaleFormat(locale, textIn(locale, 'common.format')),
    );
}

describe('describeBuild', () => {
    it('waits quietly while the first snapshot loads', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: null,
                status: SnapshotStatus.Loading,
            }),
        ).toEqual({
            detail: 'Waiting for the website.',
            label: 'Connecting',
            tone: BuildTone.Idle,
        });
    });

    it('says that the first PDF is on its way', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: null,
                status: SnapshotStatus.Missing,
            }),
        ).toEqual({
            detail: 'It appears here once the first version is ready.',
            label: 'No PDF yet',
            tone: BuildTone.Idle,
        });
    });

    it('reports a successful build with its age and page count', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: sampleSnapshot(),
                status: SnapshotStatus.Ready,
            }),
        ).toEqual({
            detail: 'The PDF has 60 pages.',
            label: 'Updated 12 sec ago',
            tone: BuildTone.Ok,
        });
    });

    it('reports a failed build with its error count', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: failedSnapshot(),
                status: SnapshotStatus.Ready,
            }),
        ).toEqual({
            detail: '1 error, 1 warning. Showing the last good version.',
            label: 'The PDF could not be updated',
            tone: BuildTone.Failed,
        });
    });

    it('leaves out what was not counted', () => {
        const failed = failedSnapshot();
        const detailOf = (diagnostics: typeof failed.build.diagnostics) =>
            describeIn(Locale.English, {
                snapshot: {
                    ...failed,
                    build: { ...failed.build, diagnostics },
                },
                status: SnapshotStatus.Ready,
            }).detail;

        expect(detailOf([])).toBe('Showing the last good version.');
        expect(detailOf(failed.build.diagnostics.slice(0, 1))).toBe(
            '1 error. Showing the last good version.',
        );
        expect(detailOf(failed.build.diagnostics.slice(1))).toBe(
            '1 warning. Showing the last good version.',
        );
    });

    it('promises no earlier version of a book that was never typeset', () => {
        const snapshot = { ...failedSnapshot(), version: null };
        const status = SnapshotStatus.Ready;

        expect(describeIn(Locale.English, { snapshot, status }).detail).toBe(
            '1 error, 1 warning. There is no earlier version yet.',
        );
        expect(
            describeIn(Locale.English, { isBuilding: true, snapshot, status })
                .detail,
        ).toBe('The first version appears as soon as it is ready.');
    });

    it('says that the first book is being made', () => {
        expect(
            describeIn(Locale.English, {
                isBuilding: true,
                snapshot: newInstallation(),
                status: SnapshotStatus.Ready,
            }).tone,
        ).toBe(BuildTone.Updating);
    });

    it('is calm about a site without a book', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: newInstallation(),
                status: SnapshotStatus.Ready,
            }),
        ).toEqual({
            detail: 'Start with the first chapter on the overview page.',
            label: 'No book yet',
            tone: BuildTone.Empty,
        });
    });

    it('says when the server stops answering', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: sampleSnapshot(),
                status: SnapshotStatus.Unreachable,
            }),
        ).toEqual({
            detail: 'The website is not responding. Showing the last version received.',
            label: 'No connection',
            tone: BuildTone.Offline,
        });
    });

    it('promises no earlier version when nothing was ever received', () => {
        expect(
            describeIn(Locale.English, { status: SnapshotStatus.Unreachable })
                .detail,
        ).toBe(
            'The website is not responding. This page reconnects by itself.',
        );
    });

    it.each([sampleSnapshot(), failedSnapshot()])(
        'says that the PDF is being updated, whatever the last build did',
        (snapshot) => {
            expect(
                describeIn(Locale.English, {
                    isBuilding: true,
                    snapshot,
                    status: SnapshotStatus.Ready,
                }),
            ).toEqual({
                detail: 'Until it is ready, you see the previous version.',
                label: 'The PDF is being updated',
                tone: BuildTone.Updating,
            });
        },
    );

    it('describes builds in Persian with Persian digits', () => {
        expect(
            describeIn(Locale.Persian, {
                snapshot: sampleSnapshot(),
                status: SnapshotStatus.Ready,
            }),
        ).toMatchObject({
            detail: `${leftToRight('PDF')} ۶۰ صفحه دارد.`,
            label: '۱۲ ثانیه پیش به‌روز شد',
        });
        expect(
            describeIn(Locale.Persian, {
                snapshot: failedSnapshot(),
                status: SnapshotStatus.Ready,
            }).detail,
        ).toBe('۱ خطا و ۱ هشدار. آخرین نسخه سالم نشان داده می‌شود.');
    });
});
