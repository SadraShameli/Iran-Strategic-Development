import type { accessMessages } from '~/lib/i18n/messages/en/access';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianAccessMessages: Translated<typeof accessMessages> = {
    again: 'ورود دوباره در زبانه تازه',
    back: 'بازگشت به صفحه نخست',
    email: 'ایمیل',
    failed: 'ورود انجام نشد. کمی بعد دوباره تلاش کنید.',
    intro: 'کتاب، پژوهش‌ها و میز کار فقط برای اعضای پروژه باز است.',
    menu: {
        contact: 'تماس',
        email: 'ارسال ایمیل',
        instagram: 'صفحه اینستاگرام، در زبانه تازه باز می‌شود',
        label: 'حساب و تنظیمات',
        site: 'وب‌سایت عمومی',
        socials: 'شبکه‌های اجتماعی',
        theme: 'پوسته',
        workspace: 'میز کار',
    },
    missing: 'ایمیل و گذرواژه را وارد کنید.',
    password: 'گذرواژه',
    signOut: 'خروج',
    signOutFailed:
        'خروج انجام نشد و هنوز در حساب خود هستید. کمی بعد دوباره تلاش کنید.',
    submit: 'ورود به میز کار',
    submitting: 'در حال ورود…',
    title: 'ورود',
    tooMany: 'تلاش‌ها بیش از حد بود. ۱۵ دقیقه صبر کنید و دوباره تلاش کنید.',
    wrong: 'ایمیل یا گذرواژه درست نیست.',
};
