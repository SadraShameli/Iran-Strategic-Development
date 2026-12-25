import type { researchMessages } from '~/lib/i18n/messages/en/research';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated, leftToRight } from '~/lib/i18n/bidi';

export const persianResearchMessages: Translated<typeof researchMessages> = {
    archive: {
        failed: 'بایگانی باز نشد',
        label: 'بایگانی پژوهش',
        loading: 'در حال باز کردن بایگانی',
        missing: 'هنوز سند پژوهشی نیست',
        missingHint: 'از مدیر وب‌سایت بخواهید سندها را اضافه کند.',
    },
    citation: {
        copied: 'کپی شد',
        copy: 'کپی ارجاع',
        document: `«${isolated('{title}')}»، ${leftToRight('{link}')}`,
        failed: 'ارجاع کپی نشد. آن را از اینجا انتخاب کنید:',
        section: `«${isolated('{title}')}»، بند «${isolated('{section}')}»، ${leftToRight('{link}')}`,
    },
    content: {
        code: 'کد',
        picture: 'تصویر در دسترس نیست',
        pictureOf: 'تصویر در دسترس نیست: <description></description>',
        scrollTable: 'برای دیدن همه ستون‌ها، جدول را به پهلو بکشید',
        table: 'جدول',
    },
    documents: {
        allKinds: 'همه دسته‌ها',
        kind: 'دسته',
        partCount: '{count, plural, other {{parts} قسمت}}',
        parts: 'قسمت‌ها',
        search: 'جست‌وجو با عنوان یا کد…',
        title: 'عنوان',
        words: 'واژه‌ها',
    },
    kinds: {
        audit: 'ممیزی‌ها',
        cluster: 'خوشه‌های شماره‌دار',
        clusterAggregate: 'جمع‌بندی خوشه‌ها',
        comparative: 'مطالعه‌های تطبیقی',
        country: 'مطالعه کشورها',
        manuscript: 'دست‌نوشته‌ها',
        protocol: 'راهنماها و شیوه‌نامه‌ها',
        rc: 'خوشه‌های پژوهشی (RC)',
        topic: 'مطالعه‌های موضوعی',
        unclassified: 'سندهای دسته‌بندی‌نشده',
    },
    reader: {
        back: 'همه سندها',
        backToResults: 'نتیجه‌های جست‌وجو',
        failed: 'سند باز نشد',
        label: 'سند',
        loading: 'در حال باز کردن سند',
        next: 'سند بعدی',
        notFound: 'سند پیدا نشد',
        notFoundHint:
            'نشانی درست نیست یا نام سند عوض شده است. سند را در فهرست پیدا کنید.',
        otherDocuments: 'سند قبلی و بعدی',
        previous: 'سند قبلی',
        words: '{count, plural, other {{words} واژه}}',
    },
    search: {
        again: 'جست‌وجوی دوباره',
        clear: 'پاک کردن جست‌وجو',
        failed: 'جست‌وجو انجام نشد',
        label: 'جست‌وجو در بایگانی پژوهش',
        line: 'سطر {line}',
        matches: '{count, plural, other {{matches} مورد}}',
        more: '{count, plural, other {نمایش {lines} سطر دیگر}}',
        noMatchesHint: 'املای دیگر یا واژه‌های کمتر را امتحان کنید.',
        noMatchesHintMode:
            'املای دیگر، واژه‌های کمتر یا حالت «شامل» را امتحان کنید.',
        partial: 'جست‌وجو طول کشید و فقط بخشی از سندها جست‌وجو شد.',
        placeholder: 'جست‌وجو در همه سندها…',
        results: 'نتیجه‌های جست‌وجو',
        searching: 'در حال جست‌وجو در سندها',
        start: 'جست‌وجو در متن همه سندها',
        startHint:
            'یک واژه یا عبارت را در همه سندها پیدا کنید، با هر املای فارسی که نوشته شده باشد.',
        summary:
            '{matchCount, plural, other {{matches} مورد}} در {documentCount, plural, other {{documents} سند}}',
    },
    tabs: {
        documents: 'سندها',
        search: 'جست‌وجو در متن‌ها',
    },
    title: 'پژوهش',
    toc: {
        headings: 'عنوان‌ها',
        label: 'در این سند',
        title: 'در این سند ({count})',
    },
};
