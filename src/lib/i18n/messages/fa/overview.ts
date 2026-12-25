import type { overviewMessages } from '~/lib/i18n/messages/en/overview';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated, leftToRight } from '~/lib/i18n/bidi';
import { unbroken } from '~/lib/i18n/unbroken';

export const persianOverviewMessages: Translated<typeof overviewMessages> = {
    cards: {
        chapters: 'فصل‌ها',
        chaptersPlanned: unbroken('{planned} در برنامه'),
        chaptersWritten: unbroken('{written} نوشته‌شده'),
        characters: unbroken('{characters} نویسه'),
        neverUpdated: 'هنوز به‌روز نشده',
        pages: 'صفحه‌ها',
        pagesDetail: 'در PDF کنونی',
        updated: 'آخرین به‌روزرسانی',
        updatedDetail: 'با ذخیره کردن، PDF تازه می‌شود',
        updateFailed: 'آخرین به‌روزرسانی انجام نشد',
        updating: 'در حال به‌روزرسانی',
        words: 'واژه‌ها',
    },
    chapters: {
        description: 'شماره صفحه‌ها از PDF کنونی گرفته شده است.',
        title: 'فصل‌ها',
    },
    charts: {
        lengths: 'تعداد واژه‌ها در هر فصل',
        lengthsDetail: `${unbroken('{words} واژه')} در {chapterCount, plural, other {${unbroken('{chapters} فصل')} نوشته‌شده}}، بدون یادداشت‌ها.`,
        ofBook: '{pages} · {share} همه واژه‌ها',
        openPart: 'دیدن این فصل‌ها در جدول',
        part: '{written} فصل از {totalCount, plural, other {{total} فصل}} نوشته شده و {planned} فصل در برنامه است',
        planned: 'در برنامه',
        progress: 'پیشرفت هر بخش',
        progressDetail: `${unbroken('{written} فصل')} از {totalCount, plural, other {${unbroken('{total} فصل')}}} نوشته شده است.`,
        share: unbroken('{written} از {total}'),
        words: '{wordCount, plural, other {{words} واژه}}',
        written: 'نوشته‌شده',
    },
    diagnostics: {
        failed: `${leftToRight('PDF')} به‌روز نشد`,
        failedDetail: 'صفحه کتاب همچنان آخرین نسخه سالم را نشان می‌دهد.',
        failedFirst: 'هنوز نسخه پیشینی برای نمایش وجود ندارد.',
        reasons: 'مشکل این است:',
        textFault:
            'به خاطر متن این قسمت، PDF ساخته نمی‌شود. آن را باز کنید و آخرین تغییر را اصلاح کنید، یا نسخه‌ای پیشین را از تاریخچه برگردانید.',
        textRemark:
            'شاید PDF در این قسمت با آنچه انتظار دارید فرق کند. آن را باز کنید و متن را ببینید.',
        unplacedFault: `${leftToRight('PDF')} ساخته نشد و جای مشکل در کتاب معلوم نیست. از مدیر وب‌سایت بخواهید جزئیات را ببیند.`,
        unplacedRemark:
            'در جزئیات نکته‌ای درباره ظاهر PDF آمده است. جای آن در کتاب معلوم نیست.',
    },
    rebuild: {
        built: `${leftToRight('PDF')} به‌روز است.`,
        failed: `${leftToRight('PDF')} به‌روز نشد. دلیل آن در همین صفحه آمده است.`,
        failedWithoutReason: `${leftToRight('PDF')} به‌روز نشد و دلیل آن معلوم نیست. اگر باز هم پیش آمد، به مدیر وب‌سایت خبر دهید.`,
        label: 'تلاش دوباره',
    },
    table: {
        actions: 'کارها',
        allParts: 'همه بخش‌ها',
        allStates: 'همه وضعیت‌ها',
        chapter: 'فصل',
        edit: 'ویرایش',
        editOf: `ویرایش ${isolated('{title}')}`,
        empty: 'هنوز فصلی نیست',
        emptyHint: 'نخستین فصل را با دکمه زیر بیفزایید.',
        lastEdited: 'آخرین ویرایش',
        length: 'تعداد صفحه',
        moreActions: `کارهای بیشتر برای ${isolated('{title}')}`,
        number: 'شماره',
        pages: 'صفحه‌ها',
        part: 'بخش',
        search: 'جست‌وجو در فصل‌ها…',
        sectionCount: '{count, plural, other {{sections} بند}}',
        sections: 'بندها',
        startWriting: 'شروع نوشتن',
        startWritingOf: `شروع نوشتن ${isolated('{title}')}`,
        state: 'وضعیت',
        title: 'فصل‌ها',
        withoutPart: 'بیرون از بخش‌ها',
        words: 'واژه‌ها',
        written: 'نوشته‌شده',
    },
    title: 'نمای کلی',
};
