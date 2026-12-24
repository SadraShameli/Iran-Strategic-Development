import type { researchMessages } from '~/lib/i18n/messages/en/research';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianResearchMessages: Translated<typeof researchMessages> = {
    archive: {
        failed: 'بایگانی باز نشد',
        failedHint: 'اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
        label: 'بایگانی پژوهش',
        loading: 'در حال باز کردن بایگانی',
        missing: 'سندهای پژوهش هنوز وارد نشده‌اند',
        missingHint: 'از مدیر سایت بخواهید سندها را وارد کند.',
        tryAgain: 'تلاش دوباره',
    },
    citation: {
        copied: 'ارجاع کپی شد',
        copy: 'کپی ارجاع',
        failed: 'ارجاع کپی نشد',
    },
    documents: {
        allKinds: 'همه دسته‌ها',
        kind: 'دسته',
        parts: 'پاره‌ها',
        search: 'جست‌وجو در عنوان‌ها و نشانی‌ها…',
        title: 'عنوان',
        words: 'واژه‌ها',
    },
    kinds: {
        audit: 'ممیزی‌ها',
        cluster: 'خوشه‌ها',
        clusterAggregate: 'جمع‌بندی خوشه‌ها',
        comparative: 'پرونده‌های تطبیقی',
        country: 'مطالعه کشورها',
        manuscript: 'دست‌نوشته‌ها',
        protocol: 'پروتکل‌ها',
        rc: 'پرونده‌های RC',
        topic: 'مطالعه‌های موضوعی',
        unclassified: 'سندهای دسته‌بندی‌نشده',
    },
    reader: {
        choose: 'یک سند پژوهشی انتخاب کنید',
        chooseHint:
            'سندی را از بایگانی انتخاب کنید یا در همه سندها با هم جست‌وجو کنید.',
        failed: 'مشکلی پیش آمد',
        failedHint: 'سند باز نشد.',
        label: 'سند',
        loading: 'در حال باز کردن سند',
        notFound: 'سند پیدا نشد',
        notFoundHint:
            'سندی با نشانی <path>{id}</path> وجود ندارد. شاید نام آن در آخرین ورود سندها عوض شده باشد.',
        words: '{count, plural, other {{words} واژه}}',
    },
    search: {
        clear: 'پاک کردن جست‌وجو',
        failed: 'جست‌وجو انجام نشد',
        label: 'جست‌وجو در بایگانی پژوهش',
        line: 'سطر {line}',
        more: '{count} مورد دیگر در این سند',
        noMatches: 'چیزی پیدا نشد',
        noMatchesHint:
            'املای دیگر، واژه‌های کمتر یا حالت «شامل» را امتحان کنید.',
        placeholder: 'جست‌وجو در همه سندها…',
        results: 'نتیجه‌های جست‌وجو',
        start: 'جست‌وجو در بایگانی پژوهش',
        startHint:
            'یک واژه یا عبارت را در همه سندها پیدا کنید، با هر املای فارسی که نوشته شده باشد.',
        stoppedEarly:
            '{summary} · جست‌وجو زودتر متوقف شد، عبارت دقیق‌تری بنویسید',
        summary:
            '{matchCount, plural, other {{matches} مورد}} در {documentCount, plural, other {{documents} سند}} · {elapsed} میلی‌ثانیه',
    },
    tabs: {
        browse: 'فهرست',
        search: 'جست‌وجو',
    },
    title: 'پژوهش',
    toc: {
        headings: 'عنوان‌ها',
        label: 'فهرست مطالب',
        title: 'فهرست مطالب · {count}',
    },
    tree: {
        clear: 'پاک کردن جست‌وجو',
        filter: 'محدود کردن فهرست سندها',
        filtered: '{shown} سند از {total} سند',
        noMatches: 'سندی پیدا نشد',
        noMatchesHint: 'واژه دیگری از عنوان را امتحان کنید.',
        placeholder: 'بخشی از عنوان یا نشانی سند…',
        summary:
            '{documentCount, plural, other {{documents} سند}} در {kindCount, plural, other {{kinds} دسته}}',
    },
};
