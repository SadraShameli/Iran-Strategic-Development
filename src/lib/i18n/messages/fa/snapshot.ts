import type { snapshotMessages } from '~/lib/i18n/messages/en/snapshot';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianSnapshotMessages: Translated<typeof snapshotMessages> = {
    empty: {
        missing: 'هنوز PDF نیست',
        missingHint:
            'PDF از متن ذخیره‌شده ساخته می‌شود و این صفحه خودش پر می‌شود.',
        signedOut: 'مهلت ورود شما تمام شده است',
        signedOutHint: 'دوباره وارد شوید؛ این صفحه خودش ادامه می‌دهد.',
        unreachable: 'ارتباط قطع است',
        unreachableHint:
            'وب‌سایت پاسخ نمی‌دهد. این صفحه خودش دوباره وصل می‌شود.',
    },
    title: 'کتاب',
};
