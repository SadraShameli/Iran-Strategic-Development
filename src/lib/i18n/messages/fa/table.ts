import type { tableMessages } from '~/lib/i18n/messages/en/table';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianTableMessages: Translated<typeof tableMessages> = {
    clear: 'پاک کردن جست‌وجو',
    next: 'صفحه بعد',
    noMatches: 'موردی پیدا نشد',
    noMatchesHint: 'واژه دیگری بنویسید یا یکی از فیلترها را بردارید.',
    noMatchesHintPlain: 'واژه دیگری بنویسید یا املای دیگری را امتحان کنید.',
    noValue: 'بدون مقدار',
    order: 'ترتیب',
    page: 'صفحه {page}',
    pages: 'صفحه‌ها: {table}',
    previous: 'صفحه قبل',
    reset: 'برداشتن فیلترها',
    reverse: 'وارونه کردن ترتیب',
    rowsPerPage: 'ردیف در هر صفحه',
    showing: '{range} از {total}',
    usualOrder: 'ترتیب معمول',
};
