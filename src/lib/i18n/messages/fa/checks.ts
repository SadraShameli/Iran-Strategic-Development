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
        anchorMissing: `این پیوند به ${isolated('{target}')} می‌رود، اما این متن چنین عنوانی ندارد. پیوند را درست کنید یا آن را پاک کنید.`,
        arabicLetters:
            'در این سطر ی یا ک عربی هست. به‌جای آن ی و ک فارسی بنویسید.',
        emoji: 'در این سطر شکلک هست. در این کتاب شکلک نمی‌آید؛ به‌جای آن واژه بنویسید.',
        fileMissing: `در ترتیب کتاب نام ${isolated('{entry}')} آمده، اما چنین متنی وجود ندارد. نام را درست کنید یا آن را بردارید.`,
        imageLeftOut:
            'در این سطر تصویر هست. در کتاب فقط توضیح تصویر می‌آید، نه خود آن. توضیح را کامل کنید یا تصویر را پاک کنید.',
        leftoverNotes:
            'هنوز {notes, plural, one {# یادداشت جامانده در متن هست. آن را پاک کنید.} other {# یادداشت جامانده در متن هست. آن‌ها را پاک کنید.}}',
        leftoverPasted:
            'هنوز {pasted, plural, one {# تکه متن چسبانده‌شده در متن هست. آن را پاک کنید.} other {# تکه متن چسبانده‌شده در متن هست. آن‌ها را پاک کنید.}}',
        leftoverPastedAndNotes:
            'هنوز {pasted, plural, other {# تکه متن چسبانده‌شده}} و {notes, plural, other {# یادداشت جامانده}} در متن هست. آن‌ها را پاک کنید.',
        linkEmpty:
            'در این سطر پیوندی بدون نشانی هست. نشانی را بنویسید یا پیوند را پاک کنید.',
        manifest:
            'ترتیب کتاب اشکالی دارد. آن را درست کنید یا نسخه‌ای پیشین را از تاریخچه برگردانید.',
        manualChapterLabel:
            'عنوان با شماره فصل شروع می‌شود. برچسبی مانند «فصل ششم» خودکار افزوده می‌شود، پس فقط عنوان را بنویسید.',
        orphanChapterFile:
            'این متن در ترتیب کتاب نیست، پس در کتاب دیده نمی‌شود. اگر از کتاب است، آن را به ترتیب کتاب بیفزایید.',
        rawHtml:
            'در این سطر کد صفحه وب هست. کد را پاک کنید و به‌جای آن از دکمه‌های ویرایشگر استفاده کنید.',
        referenceNow: `متن به «${isolated('{reference}')}» اشاره می‌کند که اکنون «${isolated('{now}')}» است. اگر منظور فصل یا بخش دیگری است، شماره را درست کنید؛ وگرنه نیازی به تغییر نیست.`,
        referenceToNoChapter: `متن به «${isolated('{reference}')}» اشاره می‌کند، اما کتاب فصل {number, number, ::group-off} ندارد. شماره را درست کنید.`,
        referenceToNoPart: `متن به «${isolated('{reference}')}» اشاره می‌کند، اما کتاب بخش {number, number, ::group-off} ندارد. شماره را درست کنید.`,
        titleMissing:
            'سطر نخست باید عنوان فصل باشد. در آغاز آن # و یک فاصله بگذارید و سپس عنوان را بنویسید.',
        titleRepeated:
            'متن عنوان فصل دیگری هم دارد. این سطر را با دکمه عنوان بند در ویرایشگر به عنوان بند تبدیل کنید.',
    },
    manifestIssues: {
        chapterFile: `نام متن فصل باید با ${leftToRight('.md')} تمام شود. نام را درست کنید.`,
        chapterForm: `هر فصل در یک بخش یا نام متن آن است یا ${leftToRight('planned:')} همراه با عنوان. این سطر را درست کنید.`,
        contentsEmpty: `کتاب خالی است. زیر ${leftToRight('contents:')} دست‌کم یک مورد بنویسید.`,
        entryForm: `این مورد روشن نیست. نام یک متن را بنویسید، یا با ${leftToRight('planned:')} آغاز کنید، یا با ${leftToRight('part:')} و ${leftToRight('chapters:')}، یا با ${leftToRight('note:')} و یکی از ${leftToRight('planned:')} و ${leftToRight('file:')}.`,
        fieldEmpty: `پس از ${leftToRight('{field}:')} چیزی نوشته نشده است. مقدار آن را بنویسید.`,
        fieldMissing: `سطر ${leftToRight('{field}:')} نوشته نشده است. آن را بیفزایید.`,
        fieldUnknown: `جای ${leftToRight('{field}:')} اینجا نیست. آن را پاک کنید.`,
        fieldWrong: `مقدار ${leftToRight('{field}:')} در اینجا درست نیست. آن را اصلاح کنید.`,
        fileRepeated: `نام ${isolated('{file}')} بیش از یک بار در ترتیب کتاب آمده است. سطرهای اضافه را پاک کنید.`,
        missing:
            'ترتیب کتاب وجود ندارد. نسخه‌ای پیشین را از تاریخچه برگردانید.',
        noteChoice: `یادداشت باید یکی از ${leftToRight('planned:')} و ${leftToRight('file:')} را داشته باشد، نه هر دو را. یکی را نگه دارید.`,
        noteFile: `نام متن یادداشت باید با ${leftToRight('.md')} تمام شود. نام را درست کنید.`,
        other: 'ترتیب کتاب در اینجا اشکالی دارد. این سطر را با سطرهای کنار آن مقایسه کنید.',
        plannedTitle: `پس از ${leftToRight('planned:')} عنوان برنامه‌ریزی‌شده یا ${leftToRight('true')} را بنویسید.`,
        syntax: 'ترتیب کتاب از اینجا به بعد خوانده نمی‌شود. فاصله‌ها، خط تیره‌ها، دونقطه‌ها و گیومه‌ها را بررسی کنید.',
        withoutFields: `ترتیب کتاب خالی است یا ${leftToRight('title:')} و ${leftToRight('contents:')} ندارد. آن‌ها را بیفزایید.`,
    },
    names: {
        arabicLetters: 'حروف عربی',
        chapterReference: 'اشاره به فصل',
        emoji: 'شکلک',
        leftoverText: 'متن جامانده',
        lostLink: 'پیوند یا تصویر',
        manifest: 'ترتیب کتاب',
        manifestFilesExist: 'متن ناموجود',
        manualChapterLabel: 'برچسب دستی فصل',
        orphanChapterFile: 'متن بیرون از کتاب',
        rawHtml: 'کد صفحه وب',
        singleChapterHeading: 'عنوان فصل',
    },
    place: {
        chapter: 'فصل {number}',
        chapterTitle: `${isolated('{place}')}: ${isolated('{title}')}`,
        line: '{place}، سطر {line}',
        note: `یادداشت «${isolated('{title}')}»`,
        text: `متن «${isolated('{name}')}»`,
    },
    refusals: {
        alreadyListed: 'این متن همین حالا در کتاب هست.',
        alreadyWritten:
            '{kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} از پیش متن دارد.',
        cannotRename:
            'نام {kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} را از اینجا نمی‌توان تغییر داد.',
        entryGone:
            'کتاب دیگر {kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} ندارد. صفحه را تازه کنید.',
        fileAppeared:
            'در این فاصله این متن ساخته شده است. صفحه را تازه کنید و دوباره امتحان کنید.',
        fileChanged:
            'در این فاصله این متن تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
        fileMissing: 'این متن دیگر وجود ندارد. صفحه را تازه کنید.',
        manifestChanged:
            'ترتیب کتاب پس از باز شدن این صفحه تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
        manifestInvalid:
            'ترتیب کتاب{line, plural, =0 {} other { در سطر {line, number, ::group-off}}} اشکالی دارد. نخست آن را درست کنید.',
        manifestMissing: 'ترتیب کتاب وجود ندارد.',
        manifestWouldBreak:
            'این تغییر ترتیب کتاب را خراب می‌کرد، پس انجام نشد.',
        nextToItself: 'هیچ موردی را نمی‌توان کنار خودش گذاشت.',
        noChapterList:
            'بخش {number, number, ::group-off} در ترتیب کتاب فهرست فصل ندارد.',
        noContents: 'ترتیب کتاب فهرست فصل ندارد.',
        notWritten: 'فقط فصل‌ها و یادداشت‌ها متن جداگانه دارند.',
        titleNeeded:
            '{kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} هنوز عنوان ندارد. نخست به آن عنوان بدهید.',
        topLevelOnly:
            '{kind, select, note {یادداشت} other {بخش}} درون بخش دیگری جا نمی‌گیرد. آن را پیش یا پس از یک بخش، یک فصل جداگانه یا یک یادداشت بگذارید.',
        undoTooLate:
            'پس از این کار، کتاب دوباره تغییر کرده است، پس دیگر از اینجا نمی‌توان آن را برگرداند.',
        unknown: `این تغییر انجام نشد. پیام وب‌سایت: ${isolated('{message}')}`,
        writtenInFile:
            'عنوان {kind, select, note {یادداشت} part {بخش} other {فصل}} {number, number, ::group-off} همان سطر نخست متن آن است. آن را در همان‌جا تغییر دهید.',
    },
    severity: {
        error: 'خطا',
        info: 'نکته',
        warning: 'هشدار',
    },
    table: {
        allFiles: 'همه جاها',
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
