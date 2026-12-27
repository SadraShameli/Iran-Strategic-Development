import { leftToRight } from '~/lib/i18n/bidi';
import type { problemMessages } from '~/lib/i18n/messages/en/problem';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianProblemMessages: Translated<typeof problemMessages> = {
    errorHint: 'دوباره تلاش کنید. اگر باز هم پیش آمد، کمی بعد برگردید.',
    errorNumber: `شماره خطا: ${leftToRight('{number}')}`,
    errorTitle: 'مشکلی پیش آمد',
    home: 'رفتن به صفحه اصلی',
    missingHint: 'شاید نشانی آن عوض شده یا چنین صفحه‌ای هرگز وجود نداشته است.',
    missingTitle: 'این صفحه وجود ندارد',
    offline:
        'ارتباط قطع است. وقتی دوباره برقرار شود، این صفحه خودش دوباره تلاش می‌کند.',
    overview: 'رفتن به نمای کلی',
    retry: 'تلاش دوباره',
};
