import { signOnTheLeft } from '~/lib/i18n/bidi';
import type { commonMessages } from '~/lib/i18n/messages/en/common';
import { persianProblemMessages } from '~/lib/i18n/messages/fa/problem';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianCommonMessages: Translated<typeof commonMessages> = {
    close: 'بستن',
    entry: {
        chapterNumber: 'فصل {number}',
        note: 'یادداشت',
        partNumber: 'بخش {number}',
        planned: 'در برنامه',
    },
    failure: {
        broken: 'در وب‌سایت مشکلی پیش آمد. کمی بعد دوباره تلاش کنید. اگر باز هم پیش آمد، به مدیر وب‌سایت خبر دهید.',
        details: 'جزئیات',
        notLoaded: 'بارگذاری نشد',
        offline:
            'ارتباط با وب‌سایت برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
        otherMember:
            'عضو دیگری در این مرورگر وارد شده است، پس چیزی تغییر نکرد. عضوی که این صفحه را باز کرده بود، می‌تواند دوباره وارد شود و بعد همین‌جا امتحان کند.',
        refused:
            'وب‌سایت این کار را نپذیرفت. دوباره تلاش کنید. اگر باز هم پیش آمد، به مدیر وب‌سایت خبر دهید.',
        signedOut:
            'مهلت ورود شما تمام شده است. دوباره وارد شوید و بعد همین‌جا امتحان کنید.',
        textsSafe: 'متن‌های شما محفوظ است و چیزی از دست نرفته است.',
        tooLong:
            'این متن بیش از حد بلند است. آن را کوتاه‌تر کنید و دوباره تلاش کنید.',
    },
    format: {
        dateTime: '{date}، {time}',
        hoursAgo: '{count, plural, other {{value} ساعت پیش}}',
        justNow: 'همین حالا',
        minutesAgo: '{value} دقیقه پیش',
        page: 'ص {page}',
        pages: 'ص {range}',
        percent: signOnTheLeft('{value}', '٪'),
        percentBelow: `کمتر از ${signOnTheLeft('{value}', '٪')}`,
        range: '{start} تا {end}',
        secondsAgo: '{value} ثانیه پیش',
    },
    language: 'زبان',
    loading: 'در حال بارگذاری',
    missingPart: {
        hint: 'بخشی از این صفحه نرسیده است و شاید بعضی دکمه‌ها کار نکنند. برای تلاش دوباره صفحه را تازه کنید.',
        reload: 'تازه کردن صفحه',
    },
    notifications: 'اعلان‌ها',
    opening: 'صفحه در حال باز شدن است',
    problem: persianProblemMessages,
    sidebar: {
        description: 'صفحه‌های میز کار و فهرست کتاب.',
        title: 'نوار کناری',
        toggle: 'نمایش یا پنهان کردن نوار کناری',
    },
    site: {
        description:
            'طرحی ملی برای اصلاح نظام آموزشی ایران که در قالب یک کتاب نوشته می‌شود.',
        name: 'مرکز مطالعات راهبردی توسعه ایران',
        reform: 'اصلاح نظام آموزشی ایران',
        share: 'نقشه ایران از نقطه‌های به‌هم‌پیوسته، همراه با نام مرکز مطالعات راهبردی توسعه ایران',
    },
    theme: {
        dark: 'تیره',
        light: 'روشن',
        system: 'هماهنگ با سیستم',
    },
};
