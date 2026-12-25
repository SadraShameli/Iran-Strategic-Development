import type { snapshotMessages } from '~/lib/i18n/messages/en/snapshot';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { leftToRight } from '~/lib/i18n/bidi';

export const persianSnapshotMessages: Translated<typeof snapshotMessages> = {
    empty: {
        missing: 'هنوز PDF نیست',
        missingHint: `${leftToRight('PDF')} از متن ذخیره‌شده ساخته می‌شود و این صفحه خودش پر می‌شود.`,
        signedOut: 'مهلت ورود شما تمام شده است',
        signedOutHint: 'دوباره وارد شوید؛ این صفحه خودش ادامه می‌دهد.',
        unreachable: 'ارتباط قطع است',
        unreachableHint:
            'وب‌سایت پاسخ نمی‌دهد. این صفحه خودش دوباره وصل می‌شود.',
    },
    newBook: {
        bookTitle: 'عنوان کتاب',
        chapterTitle: 'عنوان نخستین فصل',
        dialogHint: 'هر دو عنوان را بعداً می‌توانید عوض کنید.',
        dialogTitle: 'آغاز کتاب',
        hint: 'عنوان کتاب و نخستین فصل آن را بنویسید؛ پس از آن می‌توانید نوشتن را آغاز کنید.',
        start: 'آغاز نخستین فصل',
        submit: 'ساختن و شروع نوشتن',
        title: 'هنوز کتابی نیست',
    },
};
