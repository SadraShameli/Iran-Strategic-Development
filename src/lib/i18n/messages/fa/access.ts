import type { accessMessages } from '~/lib/i18n/messages/en/access';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianAccessMessages: Translated<typeof accessMessages> = {
    email: 'ایمیل',
    emailMissing: 'نشانی ایمیل خود را وارد کنید.',
    failed: 'ورود انجام نشد. کمی بعد دوباره تلاش کنید.',
    help: 'حساب ندارید یا گذرواژه را فراموش کرده‌اید؟ <contact>با ما تماس بگیرید</contact>',
    hidePassword: 'پنهان کردن گذرواژه',
    intro: 'کتاب، پژوهش‌ها و میز کار فقط برای اعضای پروژه باز است.',
    menu: {
        checking: 'در حال بررسی ورود شما',
        contact: 'تماس',
        instagram: 'صفحه اینستاگرام، در زبانه تازه باز می‌شود',
        label: 'حساب و تنظیمات',
        site: 'وب‌سایت عمومی',
        socials: 'شبکه‌های اجتماعی',
        theme: 'پوسته',
        workspace: 'میز کار',
    },
    newTab: 'در زبانه تازه باز می‌شود',
    password: 'گذرواژه',
    passwordMissing: 'گذرواژه خود را وارد کنید.',
    showPassword: 'نمایش گذرواژه',
    signOut: 'خروج',
    signOutFailed:
        'خروج انجام نشد و هنوز در حساب خود هستید. کمی بعد دوباره تلاش کنید.',
    submit: 'ورود به میز کار',
    submitting: 'در حال ورود…',
    title: 'ورود',
    tooMany: 'تلاش‌ها بیش از حد بود. ۱۵ دقیقه صبر کنید و دوباره تلاش کنید.',
    wrong: 'ایمیل یا گذرواژه درست نیست.',
};
