import type { checksMessages } from '~/lib/i18n/messages/en/checks';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated, leftToRight } from '~/lib/i18n/bidi';

export const persianChecksMessages: Translated<typeof checksMessages> = {
    book: {
        clean: 'موردی پیدا نشد.',
        description:
            'مواردی در فصل‌ها که در آخرین به‌روزرسانی نیازمند بازبینی بودند.',
        title: 'بررسی دست‌نوشته',
    },
    draft: {
        fixLetters: 'تبدیل به ی و ک فارسی',
        goToLine: 'رفتن به سطر',
        line: 'سطر {line}',
        title: 'یافته‌های بررسی',
    },
    findings: {
        anchorMissing: `به ${isolated('{target}')} پیوند می‌دهد، اما این فصل چنین عنوانی ندارد`,
        arabicLetters: 'ی یا ک عربی دارد؛ ی و ک فارسی بنویسید',
        emoji: 'شکلک دارد؛ در این کتاب به‌جای شکلک، واژه می‌آید',
        fileMissing: `در فهرست کتاب ${isolated('{entry}')} آمده، اما پرونده ${isolated('{file}')} وجود ندارد`,
        imageLeftOut: 'تصویر دارد؛ در کتاب فقط توضیح تصویر می‌آید، نه خود آن',
        leftoverNotes:
            'هنوز {notes, plural, other {# یادداشت جامانده}} در متن هست؛ آن را پاک کنید',
        leftoverPasted:
            'هنوز {pasted, plural, other {# تکه متن چسبانده‌شده}} در متن هست؛ آن را پاک کنید',
        leftoverPastedAndNotes:
            'هنوز {pasted, plural, other {# تکه متن چسبانده‌شده}} و {notes, plural, other {# یادداشت جامانده}} در متن هست؛ آن‌ها را پاک کنید',
        linkEmpty: 'پیوندی بدون نشانی دارد',
        manifest: `فهرست کتاب مشکلی دارد: ${isolated('{message}')}`,
        manualChapterLabel:
            'با برچسب فصل شروع می‌شود؛ برچسب‌هایی مانند «فصل ششم» خودکار افزوده می‌شوند، پس فقط عنوان را بنویسید',
        orphanChapterFile: `در فهرست کتاب (${isolated('book.yml')}) نیامده است، پس بخشی از کتاب نیست`,
        rawHtml: 'کد HTML دارد؛ به‌جای آن از Markdown استفاده کنید',
        referenceNow: 'به «{reference}» اشاره می‌کند که اکنون «{now}» است',
        referenceToNoChapter:
            'به «{reference}» اشاره می‌کند، اما کتاب فصل {number, number, ::group-off} ندارد',
        referenceToNoPart:
            'به «{reference}» اشاره می‌کند، اما کتاب بخش {number, number, ::group-off} ندارد',
        titleMissing:
            'باید با یک عنوان شروع شود: یک سطر با یک نشانه # که عنوان فصل را دارد',
        titleRepeated:
            'عنوان دومی با یک نشانه # دارد؛ برای بندها از ## استفاده کنید',
    },
    manifestIssues: {
        chapterFile: `نام پرونده فصل در اینجا باید با ${leftToRight('.md')} تمام شود و در پوشه کتاب باشد`,
        chapterForm: `هر فصل در یک بخش یا نام پرونده فصل است یا ${leftToRight('planned:')} همراه با عنوان آن`,
        contentsEmpty: `زیر ${leftToRight('contents:')} دست‌کم یک مورد لازم است`,
        entryForm: `هر مورد یا نام پرونده فصل است، یا با ${leftToRight('planned:')} نوشته می‌شود، یا با ${leftToRight('part:')} و ${leftToRight('chapters:')}، یا با ${leftToRight('note:')} و یکی از ${leftToRight('planned:')} و ${leftToRight('file:')}`,
        fieldEmpty: `مقدار ${leftToRight('{field}:')} خالی است`,
        fieldMissing: `${leftToRight('{field}:')} نوشته نشده است`,
        fieldUnknown: `${leftToRight('{field}:')} در اینجا جایی ندارد`,
        fieldWrong: `مقدار ${leftToRight('{field}:')} در اینجا درست نیست`,
        fileRepeated: `پرونده ${isolated('{file}')} بیش از یک بار در فهرست آمده است`,
        missing: `فهرست کتاب (${isolated('book.yml')}) وجود ندارد`,
        noteChoice: `یادداشت باید یکی از ${leftToRight('planned:')} و ${leftToRight('file:')} را داشته باشد، نه هر دو را`,
        noteFile: `نام پرونده یادداشت باید با ${leftToRight('.md')} تمام شود و در پوشه کتاب باشد`,
        other: `فهرست کتاب در اینجا اشکالی دارد (${leftToRight('{message}')})`,
        plannedTitle: `پس از ${leftToRight('planned:')} باید عنوان برنامه‌ریزی‌شده یا ${leftToRight('true')} بیاید`,
        syntax: `فهرست کتاب از اینجا به بعد خوانده نمی‌شود؛ فاصله‌ها، خط تیره‌ها، دونقطه‌ها و گیومه‌ها را بررسی کنید (${leftToRight('{message}')})`,
        withoutFields: `فهرست کتاب خالی است یا ${leftToRight('title:')} و ${leftToRight('contents:')} ندارد`,
    },
    names: {
        arabicLetters: 'حروف عربی',
        chapterReference: 'اشاره به فصل',
        emoji: 'شکلک',
        leftoverText: 'متن جامانده',
        lostLink: 'پیوند یا تصویر',
        manifest: 'فهرست کتاب',
        manifestFilesExist: 'پرونده ناموجود',
        manualChapterLabel: 'برچسب دستی فصل',
        orphanChapterFile: 'پرونده بیرون از کتاب',
        rawHtml: 'کد HTML',
        singleChapterHeading: 'عنوان فصل',
    },
    refusals: {
        alreadyWritten: `{kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} از پیش در ${isolated('{file}')} نوشته شده است.`,
        cannotRename:
            'نام {kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} را از اینجا نمی‌توان تغییر داد.',
        entryGone:
            'کتاب دیگر {kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} ندارد. صفحه را تازه کنید.',
        fileAppeared: `در این فاصله پرونده ${isolated('{file}')} ساخته شده است. صفحه را تازه کنید و دوباره امتحان کنید.`,
        fileChanged: `در این فاصله پرونده ${isolated('{file}')} تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.`,
        fileMissing: `پرونده ${isolated('{file}')} وجود ندارد.`,
        manifestChanged:
            'فهرست کتاب پس از باز شدن این صفحه تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
        manifestInvalid: `فهرست کتاب (${isolated('book.yml')}){line, plural, =0 {} other { در سطر {line, number, ::group-off}}} اشکالی دارد. نخست آن را درست کنید.`,
        manifestMissing: `فهرست کتاب (${isolated('book.yml')}) وجود ندارد.`,
        manifestWouldBreak: `این تغییر فهرست کتاب را خراب می‌کرد، پس انجام نشد (${leftToRight('{message}')}).`,
        nextToItself: 'هیچ موردی را نمی‌توان کنار خودش گذاشت.',
        noChapterList: `بخش {number, number, ::group-off} در ${isolated('book.yml')} فهرست ${leftToRight('chapters:')} ندارد.`,
        noContents: `فهرست کتاب (${isolated('book.yml')})، ${leftToRight('contents:')} ندارد.`,
        notWritten: 'فقط فصل‌ها و یادداشت‌ها متن جداگانه دارند.',
        titleNeeded:
            '{kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} هنوز عنوان ندارد. نخست به آن عنوان بدهید.',
        topLevelOnly:
            '{kind, select, note {یادداشت} other {بخش}} درون بخش دیگری جا نمی‌گیرد. آن را پیش یا پس از یک بخش، یک فصل جداگانه یا یک یادداشت بگذارید.',
        unknown: `پیام برنامه: ${isolated('{message}')}`,
        writtenInFile: `عنوان {kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} همان عنوان # در پرونده ${isolated('{file}')} است. آن را در همان‌جا تغییر دهید.`,
    },
    severity: {
        error: 'خطا',
        info: 'نکته',
        warning: 'هشدار',
    },
    table: {
        allFiles: 'همه پرونده‌ها',
        allNames: 'همه بررسی‌ها',
        allSeverities: 'همه درجه‌ها',
        file: 'جا',
        finding: 'یافته',
        name: 'بررسی',
        search: 'جست‌وجو در یافته‌ها…',
        severity: 'درجه',
    },
    unknown: `بررسی «${isolated('{code}')}» گزارش می‌دهد: ${isolated('{message}')}`,
};
