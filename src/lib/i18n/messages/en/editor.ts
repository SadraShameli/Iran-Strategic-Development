import { isolated } from '~/lib/i18n/bidi';

export const editorMessages = {
    addEntry: {
        action: 'Add',
        atEndOfBook: 'At the end of the book.',
    },
    codeMirror: {
        chapterText: 'Chapter text',
        currentMatch: 'current match',
        onLine: 'on line',
        replacedMatches: 'replaced $ matches',
        replacedOnLine: 'replaced match on line $',
        selectionDeleted: 'Selection deleted',
    },
    conflict: {
        back: 'Back to my text',
        backMeaning:
            'Nothing is saved yet. The next time you save, you are asked again.',
        changed: {
            description:
                'The saved text changed while you were writing. What you wrote is not saved yet.',
            keepMine: 'Keep my version',
            keepMineMeaning:
                'Your text is saved. The other version stays in the history.',
            takeTheirs: 'Use the saved version',
            takeTheirsMeaning: 'The changes you have not saved are lost.',
            title: 'This text was changed',
        },
        compare: 'Compare',
        compareMeaning: 'See the differences first, then choose.',
        deleted: {
            description: 'This text was deleted while you were writing.',
            keepMine: 'Save my text again',
            keepMineMeaning: 'The text is created again with what you wrote.',
            takeTheirs: 'Close the text',
            takeTheirsMeaning:
                'It stays deleted. What you wrote is kept as a draft in this browser.',
            title: 'This text was deleted',
        },
        hideDifferences: 'Back to the choices',
        mine: 'Your version',
        notSaved: 'Your version was not saved, but it is still here.',
        saved: 'Saved version',
    },
    diff: {
        added: '{added, plural, one {{addedLines} line added} other {{addedLines} lines added}}',
        addedAndRemoved:
            '{added, plural, one {{addedLines} line added} other {{addedLines} lines added}}, {removed, plural, other {{removedLines} removed}}',
        hidden: '{count, plural, one {{lines} unchanged line} other {{lines} unchanged lines}}',
        inline: 'In one column',
        label: 'Differences',
        layout: 'Layout',
        onlyEmpty: 'Only empty lines changed',
        removed:
            '{removed, plural, one {{removedLines} line removed} other {{removedLines} lines removed}}',
        same: 'No differences.',
        sideBySide: 'Side by side',
    },
    draft: {
        chooseFirst:
            'Choose Restore or Discard for the kept changes before you save.',
        description:
            'Kept {when}. Choose Restore to go on with them, or Discard to use the saved text.',
        discard: 'Discard',
        discardQuestion: {
            description:
                'These changes were never saved. If you discard them, nobody can bring them back.',
            keep: 'Keep them',
            submit: 'Discard',
            title: 'Discard the kept changes?',
        },
        forOther:
            'Another member has unsaved changes to this text in this browser. They stay kept for that member and are not shown here.',
        leave: 'Leave them',
        missing:
            'Kept {when}. If you restore them and save, the text is created again.',
        others: '{count, plural, one {One older draft of this text is kept as well.} other {{drafts} older drafts of this text are kept as well.}} You see the next one when you discard this one, or when you open the text again.',
        restore: 'Restore',
        stale: 'The text was saved again after these changes were kept. If you restore them, saving will ask you to compare the two versions first.',
        title: 'Unsaved changes were kept in this browser',
        unsigned:
            'It is not known who wrote these changes. Restore them only if they are yours. Otherwise leave them for the member who wrote them.',
        unsignedTitle:
            'Unsaved changes without a name were kept in this browser',
    },
    edits: {
        added: `Added “${isolated('{title}')}” to the book.`,
        moved: `Moved “${isolated('{name}')}”.`,
        outlineFollows:
            'The outline of the book shows the new title in a moment.',
        putBack: `“${isolated('{title}')}” is back in the book.`,
        rebuildFirst:
            'The book is being updated. This works again in a moment.',
        reload: 'Reload',
        removed: `Took “${isolated('{name}')}” out of the book.`,
        renamed: 'Renamed.',
        started: 'The new text is ready to write in.',
        undo: 'Undo',
        undone: 'Undone. The book is as it was before.',
        unsaved:
            'The text has changes that are not saved yet. Open it and save them first, then try again.',
        updateFailed:
            'The last update of the book failed, so its order cannot be changed now. The overview says what is wrong.',
    },
    entry: {
        cancel: 'Cancel',
        gone: 'This entry is no longer in the book: it was taken out or renamed while this was open.',
        goOn: 'Go on',
        insert: {
            addAtEnd: 'Add at the end of the book instead',
            submit: 'Add',
            title: 'Add to the book',
            write: 'Start writing now',
            writeHint:
                'Otherwise it is only announced in the outline of the book.',
        },
        kind: 'Kind',
        kinds: {
            chapter: 'Chapter',
            note: 'Note',
            part: 'Part',
        },
        label: 'Name above the title',
        labelExample: `For example “${isolated('یادداشت باغبان')}”. A note has this name instead of a chapter number.`,
        labelNeeded: 'Write the name of the note first.',
        move: {
            description:
                'Choose the new place. The numbers of the chapters change with it.',
            submit: 'Move',
            title: `Move “${isolated('{name}')}”`,
        },
        outdated:
            'The book was changed while this window was open. Nothing is lost: what you filled in is still here.',
        putBack: {
            description:
                'The text comes back as it is. Later changes to the book stay.',
            submit: 'Put back',
            title: `Put “${isolated('{name}')}” back in the book`,
        },
        remove: {
            submit: 'Take out of the book',
            title: `Take “${isolated('{name}')}” out of the book?`,
        },
        rename: {
            submit: 'Rename',
            title: 'Rename',
            writesHeading:
                'The new title also replaces the heading at the top of its text. The rest of the text does not change.',
            writesManifest: 'The new name appears in the outline of the book.',
        },
        start: {
            description:
                'It gets a page of its own with this title, and the editor opens. From then on it is a written part of the book.',
            title: `Start writing “${isolated('{name}')}”?`,
        },
        title: 'Title',
        titleNeeded: 'Write a title first.',
        translations: {
            dutch: 'Dutch',
            english: 'English',
            hint: 'The English and Dutch pages show these. Where one is empty, they show the Persian title.',
            label: 'This name in other languages (optional)',
            title: 'The title in other languages (optional)',
        },
        typed: {
            description: 'What you typed in this window is not saved.',
            keep: 'Keep typing',
            submit: 'Discard',
            title: 'Discard what you typed?',
        },
        waiting: 'Getting the latest version…',
    },
    file: {
        chooseAnother: 'Choose another text',
        failed: 'The text could not be opened',
        hasDraft:
            'Your unsaved changes to this text are kept in this browser. You can restore them once the text opens.',
        missing: 'This text does not exist',
        notKept:
            'This browser cannot keep a draft of your changes, because its storage is full or blocked. Save before you close this page.',
        notSaved:
            'The text was not saved, but what you wrote is still on this page.',
        otherMember:
            'Another member has logged in with this browser, so nothing on this page can be saved now. The text here is from the member who opened the page. That member can log in again in another tab, then save here.',
        signedOut:
            'Your login has ended, so nothing can be saved now. Your text is still on this page. Log in again, then save here.',
        untouched: 'Nothing was changed in your saved text.',
    },
    goToLine: {
        close: 'Close',
        label: 'Go to line',
        submit: 'Go',
        total: 'of {total}',
    },
    history: {
        all: 'All versions',
        byline: `${isolated('{date}')} · ${isolated('{author}')}`,
        cancel: 'Cancel',
        changed:
            'Nothing was restored: the text was saved again just now. This is the comparison with the newest text. You can restore again.',
        confirm: {
            description:
                'The text goes back to how it was on {date}. The current text stays in the history, so you can come back to it.',
            submit: 'Restore',
            title: 'Restore this version?',
        },
        current: 'Current text',
        description: 'Every saved version of this text',
        empty: {
            description: 'Every time you save, a version appears here.',
            title: 'No saved versions yet',
        },
        excerpt: `“<quote>${isolated('{text}')}</quote>”`,
        gone: 'Nothing was restored: this text was deleted in the meantime. You can still bring this version back: choose “Restore this version” again.',
        isCurrent:
            'This is the current text. Below you see what changed since the version before it.',
        isRemoved:
            'The text was deleted here, so there is nothing to restore. Choose an older version.',
        isSame: 'This version is the same as the current text, so there is nothing to restore.',
        kinds: {
            created: 'Created',
            imported: 'Original text',
            removed: 'Removed',
            restored: 'Earlier version restored',
            saved: 'Saved',
        },
        list: 'Versions',
        noAuthor: 'writer unknown',
        older: 'Show older versions',
        onlyVersion:
            'This is the current text. There is no older version to compare it with.',
        restore: 'Restore this version',
        restored: 'Restored the version of {date}.',
        savedNow: 'New: current text',
        saveFirst:
            'Save your changes first. After that you can restore an older version.',
        title: 'History',
        versionOf: 'Old: {date}',
    },
    leave: {
        description:
            'Your changes stay as a draft in this browser and you can restore them the next time you open this text.',
        notKept:
            'This browser could not keep your changes as a draft. If you leave now, they are lost. Stay here and save them first.',
        stay: 'Keep editing',
        submit: 'Leave',
        title: 'Leave without saving?',
    },
    menu: {
        addAfter: 'Add after…',
        addBefore: 'Add before…',
        addToPart: 'Add a chapter to this part…',
        edit: 'Edit',
        move: 'Move to…',
        moveDown: 'Move down',
        moveUp: 'Move up',
        remove: 'Take out of the book…',
        removes: {
            part: [
                '{count, plural, =0 {This part has no chapters.} one {Its chapter leaves the book with it.} other {Its {chapters} chapters leave the book with it.}} {written, plural, =0 {} other {No text is deleted: written chapters stay in the editor under “Not in the book”, where you can put them back. }}{planned, plural, =0 {The name of the part is not kept} one {The name of the part and its planned chapter are not kept} other {The name of the part and its {plannedChapters} planned chapters are not kept}}: to get that back, choose',
                `“${isolated('{undo}')}”`,
                'in the message that follows. The entries after it are renumbered.',
            ].join(' '),
            planned: `It is only planned, so no text is lost, but its title is not kept: to get it back, choose “${isolated('{undo}')}” in the message that follows. The entries after it are renumbered.`,
            written:
                'Its text is kept: you find it in the editor under “Not in the book”, where you can put it back. The entries after it are renumbered.',
        },
        rename: 'Rename…',
        start: 'Start writing…',
        startWriting: 'Start writing',
        where: {
            after: `After “${isolated('{name}')}”.`,
            before: `Before “${isolated('{name}')}”.`,
            endOfPart: `At the end of “${isolated('{name}')}”.`,
        },
    },
    pdf: {
        name: 'PDF',
        open: 'Open in the book viewer',
        page: 'Page {page} of {total}',
        pageAlone: 'Page {page}',
        preview: 'PDF preview',
        resize: 'Width of the text and the PDF',
        updating: 'Updating',
    },
    picker: {
        description:
            'Every chapter and note in the order of the book. You can start the planned ones here.',
        emptyHint: 'Check the spelling, or search for one word of the title.',
        maintainer: 'For the administrator',
        manifest: 'Order of the book',
        manifestHint:
            'This list decides which chapters are in the book, and in what order. You do not need it for writing: the menu beside each chapter does the same.',
        planned: 'planned',
        putBack: `Put “${isolated('{title}')}” back in the book…`,
        removed: 'Removed, with their earlier versions',
        search: 'Find a chapter…',
        startWriting: 'Start writing',
        strays: 'Not in the book',
        title: 'What do you want to work on?',
    },
    place: {
        after: `After “${isolated('{name}')}”`,
        chooseAgain: 'Choose again',
        first: 'At the start',
        gone: 'The place you chose no longer exists. Choose again where this goes.',
        now: {
            after: `It now stands after “${isolated('{name}')}”.`,
            bookStart: 'It now stands at the start of the book.',
            inPart: `It now stands in the part “${isolated('{part}')}”, after “${isolated('{name}')}”.`,
            outside: `It now stands outside the parts, after “${isolated('{name}')}”.`,
            partStart: `It now stands at the start of the part “${isolated('{part}')}”.`,
        },
        outside: 'Outside the parts',
        part: 'Part',
        position: 'Place',
        same: 'It already stands here. Choose another place.',
    },
    search: {
        close: 'Close search',
        count: '{current} of {total}',
        exact: 'Only whole words that are written exactly like this are replaced.',
        label: 'Find in this text',
        many: 'more than {total}',
        next: 'Next match',
        none: 'Nothing found',
        placeholder: 'Find in this text…',
        previous: 'Previous match',
        replace: 'Replace',
        replaceAll: 'Replace all',
        replaced:
            '{count, plural, one {{total} match replaced.} other {{total} matches replaced.}}',
        replacement: 'Replace with',
        showReplace: 'Find and replace',
        undo: 'Undo',
    },
    status: {
        failed: 'Not saved',
        kept: 'What you typed is also kept in this browser.',
        problems:
            '{count, plural, =0 {No warnings} one {{problems} warning} other {{problems} warnings}}',
        saved: 'Saved',
        saving: 'Saving…',
        unchanged: 'No changes',
        unsaved: 'Not saved yet',
        words: '{count, plural, one {{words} word} other {{words} words}}',
    },
    title: 'Editor',
    toolbar: {
        bold: 'Bold',
        bulletList: 'Bulleted list',
        halfSpace: 'Half-space',
        halfSpaceHint: `Joins two parts of one word, as in ${isolated('می‌شود')}`,
        heading: 'Section heading',
        headings: 'Headings',
        history: 'History',
        italic: 'Italic',
        label: 'Editor',
        more: 'More tools',
        numberedList: 'Numbered list',
        pdf: 'Book page beside the text',
        quote: 'Quote',
        redo: 'Redo',
        save: 'Save',
        search: 'Find in this text',
        subheading: 'Subsection heading',
        table: 'Table',
        undo: 'Undo',
    },
    view: {
        label: 'Text or book page',
        page: 'Book page',
        text: 'Text',
    },
};
