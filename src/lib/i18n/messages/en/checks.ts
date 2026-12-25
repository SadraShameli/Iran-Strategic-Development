import { isolated } from '~/lib/i18n/bidi';

export const checksMessages = {
    book: {
        clean: 'No findings.',
        description: 'What to look at in the chapters, as of the last update.',
        title: 'Manuscript checks',
    },
    draft: {
        fixLetters: `Use Persian ${isolated('ی')} and ${isolated('ک')}`,
        goToLine: 'Go to line',
        line: 'Line {line}',
        title: 'Check findings',
    },
    findings: {
        anchorMissing: `The link goes to ${isolated('{target}')}, but this text has no such heading. Correct the link or delete it.`,
        arabicLetters: `This line has an Arabic ${isolated('ي')} or ${isolated('ك')}. Write the Persian ${isolated('ی')} and ${isolated('ک')} instead.`,
        emoji: 'This line has an emoji. The book has no emoji; write a word instead.',
        fileMissing: `The order of the book names ${isolated('{entry}')}, but that text does not exist. Correct the name or take it out.`,
        imageLeftOut:
            'This line has an image. The book shows only its description, not the image. Complete the description or delete the image.',
        leftoverNotes:
            'The text still has {notes, plural, one {# leftover note. Delete it.} other {# leftover notes. Delete them.}}',
        leftoverPasted:
            'The text still has {pasted, plural, one {# pasted passage. Delete it.} other {# pasted passages. Delete them.}}',
        leftoverPastedAndNotes:
            'The text still has {pasted, plural, one {# pasted passage} other {# pasted passages}} and {notes, plural, one {# leftover note} other {# leftover notes}}. Delete them.',
        linkEmpty:
            'This line has a link without an address. Write the address or delete the link.',
        manifest:
            'The order of the book has a mistake. Correct it, or restore an earlier version from the history.',
        manualChapterLabel: `The title starts with a chapter number. A label such as “${isolated('فصل ششم')}” is added automatically, so write only the title.`,
        orphanChapterFile:
            'This text is not in the order of the book, so readers do not see it. Add it to the order if it belongs to the book.',
        rawHtml:
            'This line has code of a web page. Delete the code and use the buttons of the editor instead.',
        referenceNow: `The text mentions “${isolated('{reference}')}”, which is now “${isolated('{now}')}”. If you mean another chapter or part, correct the number. Otherwise nothing needs to change.`,
        referenceToNoChapter: `The text mentions “${isolated('{reference}')}”, but the book has no chapter {number, number, ::group-off}. Correct the number.`,
        referenceToNoPart: `The text mentions “${isolated('{reference}')}”, but the book has no part {number, number, ::group-off}. Correct the number.`,
        titleMissing:
            'The first line must be the title of the chapter. Type # and a space there, and then the title.',
        titleRepeated:
            'The text has a second chapter title. Make this line a section heading with the button for it in the editor.',
    },
    manifestIssues: {
        chapterFile:
            'The name of the chapter text must end in .md. Correct the name.',
        chapterForm:
            'A chapter in a part is the name of its text, or planned: with its title. Correct this line.',
        contentsEmpty:
            'The book is empty. Write at least one entry under contents:.',
        entryForm:
            'This entry is not clear. Write the name of a text, or start with planned:, with part: and chapters:, or with note: and planned: or file:.',
        fieldEmpty: 'There is nothing after {field}:. Write its value.',
        fieldMissing: 'The line {field}: is missing. Add it.',
        fieldUnknown: '{field}: does not belong here. Delete it.',
        fieldWrong: 'The value after {field}: does not fit here. Correct it.',
        fileRepeated: `${isolated('{file}')} is in the order of the book more than once. Delete the extra lines.`,
        missing:
            'The order of the book is missing. Restore an earlier version from the history.',
        noteChoice:
            'A note needs either planned: or file:, not both. Keep one of them.',
        noteFile:
            'The name of the text of a note must end in .md. Correct the name.',
        other: 'There is a mistake in the order of the book here. Compare this line with the lines around it.',
        plannedTitle: 'Write the planned title or true after planned:.',
        syntax: 'The order of the book cannot be read from here on. Check the spaces, dashes, colons and quotation marks.',
        withoutFields:
            'The order of the book is empty or has no title: and contents:. Add them.',
    },
    names: {
        arabicLetters: 'Arabic letters',
        chapterReference: 'Chapter reference',
        emoji: 'Emoji',
        leftoverText: 'Leftover text',
        lostLink: 'Link or image',
        manifest: 'Order of the book',
        manifestFilesExist: 'Missing text',
        manualChapterLabel: 'Typed chapter label',
        orphanChapterFile: 'Text outside the book',
        rawHtml: 'Code of a web page',
        singleChapterHeading: 'Chapter title',
    },
    place: {
        chapter: 'Chapter {number}',
        chapterTitle: `${isolated('{place}')}: ${isolated('{title}')}`,
        line: '{place}, line {line}',
        note: `Note “${isolated('{title}')}”`,
        text: `Text “${isolated('{name}')}”`,
    },
    refusals: {
        alreadyListed: 'This text is already in the book.',
        alreadyWritten:
            '{kind, select, note {Note} part {Part} other {Chapter}} {number, number, ::group-off} already has a text.',
        cannotRename:
            '{kind, select, note {Note} part {Part} other {Chapter}} {number, number, ::group-off} cannot be renamed here.',
        entryGone:
            'The book has no {kind, select, note {note} part {part} other {chapter}} {number, number, ::group-off} any more. Reload the page.',
        fileAppeared:
            'This text was created in the meantime. Reload the page and try again.',
        fileChanged:
            'This text was changed in the meantime. Reload the page and try again.',
        fileMissing: 'This text no longer exists. Reload the page.',
        manifestChanged:
            'The order of the book changed after this page was opened. Reload the page and try again.',
        manifestInvalid:
            'The order of the book has a mistake{line, plural, =0 {} other { on line {line, number, ::group-off}}}. Correct it first.',
        manifestMissing: 'The order of the book is missing.',
        manifestWouldBreak:
            'This change would damage the order of the book, so it was not made.',
        nextToItself: 'An entry cannot move next to itself.',
        noChapterList:
            'Part {number, number, ::group-off} has no list of chapters in the order of the book.',
        noContents: 'The order of the book has no list of chapters.',
        notWritten: 'Only chapters and notes have a text of their own.',
        titleNeeded:
            '{kind, select, note {Note} part {Part} other {Chapter}} {number, number, ::group-off} has no title yet. Give it one first.',
        topLevelOnly:
            'A {kind, select, note {note} other {part}} cannot stand inside a part. Place it before or after a part, a separate chapter or a note.',
        undoTooLate:
            'The book was changed again after this, so it can no longer be undone here.',
        unknown: 'The change was not made. The website reports: {message}',
        writtenInFile:
            'The title of {kind, select, note {note} part {part} other {chapter}} {number, number, ::group-off} is the first line of its text. Change it there.',
    },
    severity: {
        error: 'Error',
        info: 'Info',
        warning: 'Warning',
    },
    table: {
        allFiles: 'All places',
        allNames: 'All checks',
        allSeverities: 'All severities',
        file: 'Place',
        finding: 'Finding',
        name: 'Check',
        search: 'Search findings…',
        severity: 'Severity',
    },
    unknown: `The check “${isolated('{code}')}” reports: ${isolated('{message}')}`,
};
