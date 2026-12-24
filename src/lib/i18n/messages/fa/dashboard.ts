import type { dashboardMessages } from '~/lib/i18n/messages/en/dashboard';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianDashboardMessages: Translated<typeof dashboardMessages> = {
    buildStatus: {
        announcement: '{label}. {detail}',
        built: '{time} به‌روز شد',
        builtDetail: 'PDF {pageCount, plural, other {{pages} صفحه}} دارد.',
        connecting: 'در حال اتصال',
        connectingDetail: 'در انتظار سرور.',
        failed: 'PDF به‌روز نشد',
        failedDetail:
            '{errorCount, plural, other {{errors} خطا}} و {warningCount, plural, other {{warnings} هشدار}}. آخرین نسخه سالم نشان داده می‌شود.',
        missing: 'هنوز PDF نیست',
        missingDetail: 'پس از آماده شدن نخستین نسخه، اینجا دیده می‌شود.',
        offline: 'ارتباط قطع است',
        offlineDetail:
            'سرور پاسخ نمی‌دهد. آخرین نسخه دریافت‌شده نشان داده می‌شود.',
        signedOut: 'مهلت ورود شما تمام شده است',
        signedOutDetail: 'در زبانه‌ای تازه دوباره وارد شوید.',
    },

    crumbs: {
        chooseChapter: 'انتخاب فصلی دیگر',
        choosePart: 'انتخاب بخشی دیگر',
        chooseSection: 'انتخاب بندی دیگر',
    },
    header: {
        back: 'بازگشت',
        breadcrumb: 'مسیر صفحه',
        forward: 'جلو',
        toggleSidebar: 'باز و بسته کردن نوار کناری',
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
        noMatch: 'عنوانی پیدا نشد',
        noMatchHint: 'حرف‌های کمتر، املای دیگر یا شماره فصل را امتحان کنید.',
        noSections: 'بدون بند',
        noSectionsHint: 'برای خواندن از صفحه اول، آن را باز کنید.',
        notWritten: 'هنوز نوشته نشده',
        notWrittenHint:
            'این فصل در برنامه است و صفحه‌هایش فعلا جای خالی آن را نگه می‌دارند.',
        open: 'باز کردن',
        openChapter: 'باز کردن فصل',
        openNote: 'باز کردن یادداشت',
        openOutline: 'باز کردن فهرست کتاب',
        openPart: 'باز کردن بخش',
        openSection: 'باز کردن بند',
        openSubsection: 'باز کردن زیربند',
        outline: 'فهرست',
        search: 'جست‌وجو در فصل‌ها و بندها',
        searchPlaceholder: 'جست‌وجو در فصل‌ها و بندها…',
        sections: 'بندها',
        switchColumn: 'رفتن به ستون دیگر',
        title: 'فهرست کتاب',
    },
    outline: {
        collapseAll: 'بستن همه',
        collapseSections: 'بستن بندهای {title}',
        collapseSubsections: 'بستن زیربندهای {title}',
        expandAll: 'باز کردن همه',
        expandSections: 'باز کردن بندهای {title}',
        expandSubsections: 'باز کردن زیربندهای {title}',
        moreActions: 'کارهای بیشتر برای {title}',
        note: 'یادداشت',
        planned: 'در برنامه',
        title: 'فهرست',
    },
    resize: {
        hint: 'برای تغییر اندازه بکشید؛ برای بازگشت به اندازه اول دوبار کلیک کنید',
        label: 'پهنای نوار کناری',
    },
};
