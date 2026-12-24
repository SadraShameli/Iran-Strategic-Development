import type { tableMessages } from '~/lib/i18n/messages/en/table';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const persianTableMessages: Translated<typeof tableMessages> = {
    clear: 'پاک کردن جست‌وجو',
    next: 'صفحه بعد',
    noMatches: 'موردی پیدا نشد',
    noMatchesHint: 'واژه دیگری بنویسید یا یکی از فیلترها را بردارید.',
    page: 'صفحه {page}',
    pages: 'صفحه‌ها: {table}',
    previous: 'صفحه قبل',
    reset: 'بازنشانی',
    rowsPerPage: 'ردیف در هر صفحه',
    showing: '{start} تا {end} از {total}',
};
