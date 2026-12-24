import { describe, expect, it } from 'vitest';

import {
    type BuildDescription,
    BuildTone,
    describeBuild,
} from '~/components/dashboard/buildStatus';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { Locale } from '~/lib/i18n/Locale';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { textIn } from '~/lib/i18n/textIn';

import { failedSnapshot, sampleSnapshot } from '../fixtures';

const NOW = Date.parse('2026-10-10T08:00:12.000Z');

function describeIn(
    locale: Locale,
    state: Parameters<typeof describeBuild>[0],
): BuildDescription {
    return describeBuild(
        state,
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
            detail: 'Waiting for the server.',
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
            label: 'Updated 12s ago',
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

    it('says when the server stops answering', () => {
        expect(
            describeIn(Locale.English, {
                snapshot: sampleSnapshot(),
                status: SnapshotStatus.Unreachable,
            }),
        ).toEqual({
            detail: 'The server is not responding. Showing the last version received.',
            label: 'Offline',
            tone: BuildTone.Offline,
        });
    });

    it('describes builds in Persian with Persian digits', () => {
        expect(
            describeIn(Locale.Persian, {
                snapshot: sampleSnapshot(),
                status: SnapshotStatus.Ready,
            }),
        ).toMatchObject({
            detail: 'PDF ۶۰ صفحه دارد.',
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
