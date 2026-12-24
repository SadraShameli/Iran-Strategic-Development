import type { searchMessages } from '~/lib/i18n/messages/en/search';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianSearchMessages: Translated<typeof searchMessages> = {
    blockKinds: {
        all: 'همه نوع‌ها',
        code: 'کد',
        heading: 'عنوان',
        label: 'نوع متن',
        listItem: 'مورد فهرست',
        paragraph: 'متن',
        quote: 'نقل‌قول',
        tableRow: 'سطر جدول',
    },
    label: 'جست‌وجو در کتاب',
    modes: {
        contains: 'شامل',
        exact: 'عین عبارت',
        label: 'شیوه جست‌وجو',
        wholeWord: 'واژه کامل',
    },
    noMatches: 'برای «<query>{text}</query>» چیزی پیدا نشد',
    note: 'یادداشت',
    palette: {
        chaptersAndNotes: 'فصل‌ها و یادداشت‌ها',
        description:
            'در همه صفحه‌ها جست‌وجو کنید یا به یک فصل، یادداشت یا شماره صفحه بروید.',
        empty: 'هنوز فصلی وجود ندارد.',
        goTo: 'رفتن به',
        goToPage: 'رفتن به صفحه {page}',
        matches: 'در متن کتاب',
        noMatches: 'برای «<query>{text}</query>» چیزی پیدا نشد.',
        placeholder: 'جست‌وجو در کتاب یا شماره صفحه…',
        planned: 'در برنامه',
        searching: 'در حال جست‌وجو…',
        seeAll: '{count, plural, other {دیدن همه {total} نتیجه}}',
        suggestions: 'پیشنهادها',
    },
    placeholder: 'جست‌وجو در کتاب…',
    results: {
        clear: 'پاک کردن جست‌وجو',
        label: 'نتیجه‌های جست‌وجو',
        noMatchesHint: 'واژه‌های کمتر یا املای دیگری را امتحان کنید.',
        noMatchesNarrowed:
            'برای نتیجه بیشتر، همه کتاب را با حالت «شامل» جست‌وجو کنید.',
        reset: 'برداشتن محدودیت‌ها',
        showing: 'نمایش {shown} نتیجه از {total} نتیجه',
        showMore: 'نمایش بیشتر',
        start: 'جست‌وجو در همه واژه‌های کتاب',
        startHint:
            'املاهای گوناگون فارسی یکسان به شمار می‌آیند: «ی» و «ک» با شکل فارسی یا عربی، با نیم‌فاصله یا بدون آن، و رقم‌های فارسی، عربی یا لاتین.',
        total: '{count, plural, other {{total} نتیجه}}',
        unavailable: 'جست‌وجو هنوز آماده نیست',
    },
    scope: {
        chapter: 'فصل {number}',
        everywhere: 'همه کتاب',
        label: 'محدوده',
        note: 'یادداشت {number}',
    },
    title: 'جست‌وجو',
    unavailableHint: 'جست‌وجو پس از به‌روزرسانی بعدی آماده می‌شود.',
};
