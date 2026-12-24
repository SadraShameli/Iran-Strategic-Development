export const checksMessages = {
    book: {
        clean: 'No findings.',
        description: 'What to look at in the chapters, as of the last update.',
        title: 'Manuscript checks',
    },
    draft: {
        fixLetters: 'Use Persian ی and ک',
        goToLine: 'Go to line',
        line: 'Line {line}',
        title: 'Check findings',
    },
    findings: {
        anchorMissing:
            'links to {target}, but this chapter has no such heading',
        arabicLetters: 'uses Arabic ي or ك; write Persian ی and ک',
        emoji: 'contains an emoji; the book uses words instead',
        fileMissing: 'lists {entry}, but {file} does not exist',
        imageLeftOut:
            'contains an image; the book shows only its description, not the image',
        leftoverNotes:
            'still contains {notes, plural, one {# leftover note} other {# leftover notes}}; remove them',
        leftoverPasted:
            'still contains {pasted, plural, one {# pasted passage} other {# pasted passages}}; remove them',
        leftoverPastedAndNotes:
            'still contains {pasted, plural, one {# pasted passage} other {# pasted passages}} and {notes, plural, one {# leftover note} other {# leftover notes}}; remove them',
        linkEmpty: 'contains a link without an address',
        manifest: '{message}',
        manualChapterLabel:
            'starts with a chapter label; labels like «فصل ششم» are added automatically, so write only the title',
        orphanChapterFile:
            'is not listed in book.yml, so it is not part of the book',
        rawHtml: 'contains HTML; use Markdown instead',
        referenceNow: 'mentions «{reference}», which is now «{now}»',
        referenceToNoChapter:
            'mentions «{reference}», but the book has no chapter {number, number, ::group-off}',
        referenceToNoPart:
            'mentions «{reference}», but the book has no part {number, number, ::group-off}',
        titleMissing:
            'must start with one # heading that holds the chapter title',
        titleRepeated: 'has a second # heading; use ## for sections',
    },
    manifestIssues: {
        chapterFile: 'the chapter file here must be a .md file of the book',
        chapterForm:
            'a chapter in a part is either a chapter file or planned: with its title',
        contentsEmpty: 'the book needs at least one entry under contents:',
        entryForm:
            'an entry is a chapter file, or starts with planned:, with part: and chapters:, or with note: and planned: or file:',
        fieldEmpty: '{field}: is empty',
        fieldMissing: '{field}: is missing',
        fieldUnknown: '{field}: does not belong here',
        fieldWrong: '{field}: has a value that does not fit here',
        fileRepeated: '{file} is listed more than once',
        missing: 'the contents list of the book, book.yml, is missing',
        noteChoice: 'a note needs either planned: or file:, not both',
        noteFile: 'the file of a note must be a .md file of the book',
        other: 'the contents list has a mistake here ({message})',
        plannedTitle: 'planned: must be followed by the planned title or true',
        syntax: 'the contents list cannot be read from here on; check the spaces, dashes, colons and quotation marks ({message})',
        withoutFields:
            'the contents list is empty or has no title: and contents:',
    },
    names: {
        arabicLetters: 'Arabic letters',
        chapterReference: 'Chapter reference',
        emoji: 'Emoji',
        leftoverText: 'Leftover text',
        lostLink: 'Link or image',
        manifest: 'Contents list',
        manifestFilesExist: 'Missing file',
        manualChapterLabel: 'Typed chapter label',
        orphanChapterFile: 'File outside the book',
        rawHtml: 'HTML code',
        singleChapterHeading: 'Chapter title',
    },
    refusals: {
        alreadyWritten:
            '{kind, select, note {Note} part {Part} other {Chapter}} {number, number, ::group-off} is already written in {file}.',
        cannotRename:
            '{kind, select, note {Note} part {Part} other {Chapter}} {number, number, ::group-off} cannot be renamed here.',
        entryGone:
            'The book has no {kind, select, note {note} part {part} other {chapter}} {number, number, ::group-off} any more. Reload the page.',
        fileAppeared:
            '{file} was created in the meantime. Reload the page and try again.',
        fileChanged:
            '{file} was changed in the meantime. Reload the page and try again.',
        fileMissing: '{file} is missing.',
        manifestChanged:
            'The contents list changed after this page was opened. Reload the page and try again.',
        manifestInvalid:
            'The contents list, book.yml, has a mistake{line, plural, =0 {} other { on line {line, number, ::group-off}}}. Correct it first.',
        manifestMissing: 'The contents list of the book, book.yml, is missing.',
        manifestWouldBreak:
            'This change would damage the contents list, so it was not made ({message}).',
        nextToItself: 'An entry cannot move next to itself.',
        noChapterList:
            'Part {number, number, ::group-off} has no chapters: list in book.yml.',
        noContents: 'The contents list, book.yml, has no contents:.',
        notWritten: 'Only chapters and notes have a text of their own.',
        titleNeeded:
            '{kind, select, note {Note} part {Part} other {Chapter}} {number, number, ::group-off} has no title yet. Give it one first.',
        topLevelOnly:
            'A {kind, select, note {note} other {part}} cannot stand inside a part. Place it before or after a part, a separate chapter or a note.',
        unknown: '{message}',
        writtenInFile:
            'The title of {kind, select, note {note} part {part} other {chapter}} {number, number, ::group-off} is the # heading in {file}. Change it there.',
    },
    severity: {
        error: 'error',
        info: 'info',
        warning: 'warning',
    },
    table: {
        allFiles: 'All files',
        allNames: 'All checks',
        allSeverities: 'All severities',
        file: 'Location',
        finding: 'Finding',
        name: 'Check',
        search: 'Search findings…',
        severity: 'Severity',
    },
    unknown: 'The check “{code}” reports: {message}',
};
