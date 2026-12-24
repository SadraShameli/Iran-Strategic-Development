import type { overviewMessages } from '~/lib/i18n/messages/en/overview';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianOverviewMessages: Translated<typeof overviewMessages> = {
    cards: {
        chapters: 'فصل‌ها',
        chaptersDetail:
            '{written} نوشته‌شده · {planned} در برنامه · {noteCount, plural, other {{notes} یادداشت}}',
        characters: '{characters} نویسه',
        neverUpdated: 'هنوز نه',
        pages: 'صفحه‌ها',
        pagesDetail: 'شماره‌گذاری پیوسته',
        updated: 'آخرین به‌روزرسانی',
        updatedDetail: 'پس از هر ذخیره',
        updateFailed: 'آخرین تلاش ناموفق',
        words: 'واژه‌ها',
    },
    chapters: {
        description: 'شماره صفحه‌ها از PDF کنونی گرفته شده است.',
        title: 'فصل‌ها',
    },
    charts: {
        lengths: 'تعداد واژه‌ها در هر فصل',
        lengthsDetail:
            '{words} واژه در {chapterCount, plural, other {{chapters} فصل نوشته‌شده}}، بدون یادداشت‌ها.',
        part: '{written} فصل از {totalCount, plural, other {{total} فصل}} نوشته شده و {planned} فصل در برنامه است',
        planned: 'در برنامه',
        progress: 'پیشرفت هر بخش',
        progressDetail:
            '{written} فصل از {totalCount, plural, other {{total} فصل}} نوشته شده است.',
        share: '{written} از {total}',
        split: '{written} نوشته‌شده · {planned} در برنامه',
        words: '{wordCount, plural, other {{words} واژه}}',
        written: 'نوشته‌شده',
    },
    diagnostics: {
        failed: 'PDF به‌روز نشد',
        failedDetail: 'صفحه کتاب همچنان آخرین نسخه سالم را نشان می‌دهد.',
        reasons: 'مشکل این است:',
    },
    rebuild: {
        built: 'PDF به‌روز است.',
        failed: 'PDF به‌روز نشد. دلیل آن در همین صفحه آمده است.',
        label: 'تلاش دوباره',
    },
    table: {
        actions: 'کارها',
        allParts: 'همه بخش‌ها',
        allStates: 'همه وضعیت‌ها',
        chapter: 'فصل',
        edit: 'ویرایش',
        empty: 'هنوز فصلی نیست',
        emptyHint: 'نخستین فصل را با دکمه بالا بیفزایید.',
        lastEdited: 'آخرین ویرایش',
        length: 'تعداد صفحه',
        moreActions: 'کارهای بیشتر برای {title}',
        note: 'یادداشت',
        number: 'شماره',
        pages: 'صفحه‌ها',
        pageSpan: '{start} تا {end}',
        part: 'بخش',
        planned: 'در برنامه',
        rebuildFirst: 'پس از به‌روز شدن PDF در دسترس است.',
        search: 'جست‌وجو در فصل‌ها…',
        sections: 'بندها',
        startWriting: 'شروع نوشتن',
        state: 'وضعیت',
        title: 'فصل‌ها',
        withoutPart: 'بیرون از بخش‌ها',
        words: 'واژه‌ها',
        written: 'نوشته‌شده',
    },
    title: 'نمای کلی',
};
