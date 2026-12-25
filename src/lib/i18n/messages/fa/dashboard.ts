import type { dashboardMessages } from '~/lib/i18n/messages/en/dashboard';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated, leftToRight } from '~/lib/i18n/bidi';

export const persianDashboardMessages: Translated<typeof dashboardMessages> = {
    buildStatus: {
        announcement: '{label}. {detail}',
        built: '{time} به‌روز شد',
        builtDetail: `${leftToRight('PDF')} {pageCount, plural, other {{pages} صفحه}} دارد.`,
        connecting: 'در حال اتصال',
        connectingDetail: 'در انتظار وب‌سایت.',
        failed: `${leftToRight('PDF')} به‌روز نشد`,
        failedBoth:
            '{errorCount, plural, other {{errors} خطا}} و {warningCount, plural, other {{warnings} هشدار}}.',
        failedErrors: '{errorCount, plural, other {{errors} خطا}}.',
        failedFirst: 'هنوز نسخه پیشینی وجود ندارد.',
        failedKept: 'آخرین نسخه سالم نشان داده می‌شود.',
        failedWarnings: '{warningCount, plural, other {{warnings} هشدار}}.',
        missing: 'هنوز PDF نیست',
        missingDetail: 'پس از آماده شدن نخستین نسخه، اینجا دیده می‌شود.',
        noBook: 'هنوز کتابی نیست',
        noBookDetail: 'نخستین فصل را در صفحه نمای کلی آغاز کنید.',
        offline: 'ارتباط قطع است',
        offlineDetail:
            'وب‌سایت پاسخ نمی‌دهد. آخرین نسخه دریافت‌شده نشان داده می‌شود.',
        offlineFirstDetail:
            'وب‌سایت پاسخ نمی‌دهد. این صفحه خودش دوباره وصل می‌شود.',
        reasons: 'دیدن دلیل',
        signedOut: 'مهلت ورود شما تمام شده است',
        signedOutDetail: 'پس از ورود، این صفحه خودش ادامه می‌دهد.',
        updating: `${leftToRight('PDF')} در حال به‌روزرسانی است`,
        updatingDetail: 'تا آماده شدن آن، نسخه پیشین را می‌بینید.',
        updatingFirstDetail: 'نخستین نسخه پس از آماده شدن دیده می‌شود.',
    },

    crumbs: {
        chooseChapter: 'انتخاب فصلی دیگر',
        choosePart: 'انتخاب بخشی دیگر',
        chooseSection: 'انتخاب بندی دیگر',
    },
    header: {
        back: 'عقب',
        breadcrumb: 'مسیر صفحه',
        forward: 'جلو',
    },
    navigation: {
        book: 'کتاب',
        editor: 'ویرایشگر',
        overview: 'نمای کلی',
        research: 'پژوهش',
        search: 'جست‌وجو',
    },
    navigator: {
        allChapters: 'همه فصل‌ها',
        chapters: 'فصل‌ها',
        clearSearch: 'پاک کردن جست‌وجو',
        close: 'بستن',
        description:
            'فصل را از ستون راست و بند را از ستون چپ انتخاب کنید، یا در همه عنوان‌ها جست‌وجو کنید و سپس آن را باز کنید.',
        headingsFound: 'عنوان‌های پیداشده',
        move: 'جابه‌جایی',
        noChapters: 'هنوز فصلی نیست',
        noChaptersHint: 'با افزودن نخستین فصل، فهرست کتاب اینجا دیده می‌شود.',
        noMatchHint: 'حرف‌های کمتر، املای دیگر یا شماره فصل را امتحان کنید.',
        noSections: 'بدون بند',
        noSectionsHint: 'برای خواندن از صفحه نخست، آن را باز کنید.',
        notWritten: 'هنوز نوشته نشده',
        notWrittenHint:
            'این فصل در برنامه است و صفحه‌هایش فعلاً جای خالی آن را نگه می‌دارند.',
        open: 'باز کردن',
        openChapter: 'باز کردن فصل',
        openNote: 'باز کردن یادداشت',
        openOutline: 'باز کردن فهرست کتاب',
        openPart: 'باز کردن بخش',
        openSection: 'باز کردن بند',
        openSubsection: 'باز کردن زیربند',
        outline: 'فهرست کتاب',
        search: 'جست‌وجو در فصل‌ها و بندها',
        searchPlaceholder: 'جست‌وجو در فصل‌ها و بندها…',
        sections: 'بندها',
        switchColumn: 'رفتن به ستون دیگر',
        title: 'فهرست کتاب',
    },
    outline: {
        collapseAll: 'بستن همه',
        collapseSections: `بستن بندهای ${isolated('{title}')}`,
        collapseSubsections: `بستن زیربندهای ${isolated('{title}')}`,
        empty: 'هنوز فصلی نیست',
        expandAll: 'باز کردن همه',
        expandSections: `باز کردن بندهای ${isolated('{title}')}`,
        expandSubsections: `باز کردن زیربندهای ${isolated('{title}')}`,
        moreActions: `کارهای بیشتر برای ${isolated('{title}')}`,
        title: 'فهرست کتاب',
    },
    resize: {
        hint: 'برای تغییر اندازه بکشید؛ برای بازگشت به اندازه اول دوبار کلیک کنید',
        label: 'پهنای نوار کناری',
    },
};
