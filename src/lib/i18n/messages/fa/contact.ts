import { leftToRight } from '~/lib/i18n/bidi';
import type { contactMessages } from '~/lib/i18n/messages/en/contact';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianContactMessages: Translated<typeof contactMessages> = {
    description:
        'پرسش، نقد یا پیشنهاد خود را درباره طرح اصلاح نظام آموزشی ایران با مرکز مطالعات راهبردی توسعه ایران در میان بگذارید.',
    direct: {
        copied: 'کپی شد',
        copy: 'کپی نشانی ایمیل',
        copyFailed: 'نشانی کپی نشد. آن را انتخاب و دستی کپی کنید.',
        email: 'ایمیل',
        heading: 'ارتباط مستقیم',
        instagram: 'اینستاگرام',
        newTab: '{handle}، در زبانه تازه باز می‌شود',
    },
    form: {
        email: 'ایمیل',
        emailProblem: `نشانی ایمیل را درست وارد کنید، مانند ${leftToRight('name@example.com')}.`,
        failed: 'پیام شما فرستاده نشد. دوباره تلاش کنید یا به <address></address> بنویسید.',
        message: 'پیام',
        messageProblem: 'متن پیام را بنویسید.',
        messageTooLong:
            '{count, plural, other {پیام شما {excess} حرف بلندتر از اندازه است. حداکثر {limit} حرف جا می‌گیرد.}}',
        name: 'نام',
        nameProblem: 'نام خود را بنویسید.',
        nameTooLong:
            '{count, plural, other {نام {excess} حرف بلندتر از اندازه است. حداکثر {limit} حرف جا می‌گیرد.}}',
        privacy:
            'بخوانید <privacy>چه چیزی را درباره شما نگه می‌داریم</privacy>.',
        send: 'ارسال پیام',
        sending: 'در حال ارسال…',
        tooMany:
            'شمار پیام‌ها از حد مجاز گذشته است. یک ساعت دیگر دوباره تلاش کنید یا به <address></address> بنویسید.',
        unchecked:
            'بررسی امنیتی تأیید نشد. صبر کنید تا تمام شود یا صفحه را تازه کنید و دوباره تلاش کنید. می‌توانید به <address></address> هم بنویسید.',
        unavailable:
            'ارسال پیام از این فرم فعلاً ممکن نیست. لطفاً به <address></address> بنویسید.',
        website: 'این خانه را خالی بگذارید',
    },
    heading: 'تماس <mark>با مرکز</mark>',
    lead: 'پرسش، نقد یا پیشنهاد خود را درباره طرح اصلاح نظام آموزشی ایران برای ما بنویسید.',
    sent: {
        again: 'نوشتن پیام دیگر',
        heading: 'پیام شما دریافت شد',
        text: 'از پیام شما سپاسگزاریم. پاسخ را به این نشانی می‌فرستیم:',
    },
    title: 'تماس',
};
