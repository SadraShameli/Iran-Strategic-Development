import type { commonMessages } from '~/lib/i18n/messages/en/common';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianCommonMessages: Translated<typeof commonMessages> = {
    close: 'بستن',
    format: {
        hoursAgo: '{value} ساعت پیش',
        justNow: 'همین حالا',
        milliseconds: '{value} میلی‌ثانیه',
        minutesAgo: '{value} دقیقه پیش',
        page: 'ص {page}',
        pages: 'ص {start} تا {end}',
        seconds: '{value} ثانیه',
        secondsAgo: '{value} ثانیه پیش',
    },
    language: 'زبان',
    notifications: 'اعلان‌ها',
    problem: {
        errorHint: 'دوباره تلاش کنید. اگر باز هم پیش آمد، کمی بعد برگردید.',
        errorTitle: 'مشکلی پیش آمد',
        home: 'رفتن به صفحه نخست',
        missingHint:
            'شاید نشانی آن عوض شده یا چنین صفحه‌ای هرگز وجود نداشته است.',
        missingTitle: 'این صفحه وجود ندارد',
        retry: 'تلاش دوباره',
    },
    sidebar: {
        description: 'صفحه‌های میز کار و فهرست کتاب.',
        title: 'نوار کناری',
        toggle: 'نمایش یا پنهان کردن نوار کناری',
    },
    site: {
        description:
            'طرحی ملی برای اصلاح نظام آموزشی ایران که در قالب یک کتاب نوشته می‌شود.',
        name: 'اصلاح نظام آموزشی ایران',
        nameLead: 'اصلاح نظام آموزشی ایران',
        nameRest: 'مرکز مطالعات راهبردی توسعه ایران',
    },
    theme: {
        dark: 'تیره',
        label: 'تغییر پوسته',
        light: 'روشن',
        system: 'هماهنگ با سیستم',
    },
};
