export const editorMessages = {
    addEntry: {
        action: 'Add',
        atEndOfBook: 'At the end of the book.',
    },
    codeMirror: {
        all: 'all',
        byWord: 'by word',
        chapterText: 'Chapter text',
        close: 'close',
        currentMatch: 'current match',
        diagnostics: 'Diagnostics',
        find: 'Find',
        go: 'go',
        goToLine: 'Go to line',
        matchCase: 'match case',
        next: 'next',
        noDiagnostics: 'No diagnostics',
        onLine: 'on line',
        previous: 'previous',
        regexp: 'regexp',
        replace: 'replace',
        replaceAll: 'replace all',
        replacedMatches: 'replaced $ matches',
        replacedOnLine: 'replaced match on line $',
        replaceField: 'Replace',
        selectionDeleted: 'Selection deleted',
    },
    conflict: {
        changed: {
            description:
                'The saved text changed while you were writing: someone else saved it, or you did in another tab. Your changes are not saved yet. If you keep your version, it replaces the saved one. If you use the saved version, your unsaved changes are lost. You can compare the two first.',
            keepMine: 'Keep my version',
            takeTheirs: 'Use the saved version',
            title: 'This text was changed',
        },
        compare: 'Compare',
        deleted: {
            description:
                'This text was deleted while you were editing. If you save your text, it is created again. If you close it, it stays deleted and your text is not saved.',
            keepMine: 'Save my text again',
            takeTheirs: 'Close the file',
            title: 'This text was deleted',
        },
        hideDifferences: 'Hide differences',
        mine: 'Your version',
        notSaved: 'Your version was not saved, but it is still here.',
        saved: 'Saved version',
    },
    diff: {
        hidden: '{count, plural, one {{lines} unchanged line} other {{lines} unchanged lines}}',
        inline: 'Inline',
        layout: 'Layout',
        same: 'No differences.',
        sideBySide: 'Side by side',
    },
    draft: {
        chooseFirst:
            'Choose Restore or Discard for the kept changes before you save.',
        description:
            'From {when}. The text stays read-only until you choose: restore them to keep writing, or discard them for good and use the saved text.',
        discard: 'Discard',
        missing:
            'From {when}. Restore them to go on writing: when you save, the file is created again. If you discard them, they are gone for good.',
        others: '{count, plural, one {One older draft of this file is kept as well.} other {{drafts} older drafts of this file are kept as well.}} You see the next one when you discard this one, or when you open the file again.',
        restore: 'Restore',
        stale: 'The text was saved again after these changes were kept. If you restore them, saving will ask you to compare the two versions first.',
        title: 'Unsaved changes were kept in this browser',
    },
    edits: {
        added: 'Added «{title}» to the book.',
        moved: 'Moved «{name}».',
        rebuildFirst:
            'The book is being updated. This works again in a moment.',
        reload: 'Reload',
        removed: 'Removed «{name}» from the book.',
        renamed: 'Renamed.',
        started: 'The new file is ready to write in.',
    },
    entry: {
        cancel: 'Cancel',
        gone: 'This entry is no longer in the book: it was removed or renamed while this was open. Close and try again.',
        insert: {
            createFile: 'Create its file now',
            createFileHint: 'Otherwise it is listed as planned.',
            submit: 'Add',
            title: 'Add to the book',
        },
        kind: 'Kind',
        kinds: {
            chapter: 'Chapter',
            note: 'Note',
            part: 'Part',
        },
        label: 'Label',
        labelExample: 'For example «یادداشت»',
        remove: {
            submit: 'Remove',
            title: 'Remove <entry>«{name}»</entry> from the book?',
        },
        rename: {
            submit: 'Rename',
            title: 'Rename',
            writesHeading:
                'The new title also replaces the heading at the top of its text. The rest of the text does not change.',
            writesManifest: 'The new name appears in the contents of the book.',
        },
        title: 'Title',
    },
    failure: {
        forbidden: 'The book can only be changed from this website.',
        noDetail: 'The request failed ({reason}).',
        reported: '{reason}',
        signedOut: 'Your login has ended. Log in again, then try again here.',
        unreachable:
            'The website could not be reached. Check your internet connection and try again.',
    },
    file: {
        chooseAnother: 'Choose another file',
        failed: 'The file could not be opened',
        hasDraft:
            'Your unsaved changes to this file are kept in this browser. You can restore them once the file opens.',
        missing: 'This file does not exist',
        notKept:
            'This browser cannot keep a draft of your changes, because its storage is full or blocked. Save before you close this page.',
        notSaved:
            'The file was not saved, but your text is still on this page. {reason}',
        retry: 'Try again',
        signedOut:
            'Your login has ended, so nothing can be saved now. Your text is still on this page. Log in again, then save here.',
    },
    history: {
        all: 'All versions',
        authors: {
            import: 'Imported',
            local: 'Unnamed',
        },
        byline: '{date} · {author}',
        cancel: 'Cancel',
        changed:
            'Nothing was restored, because the text was changed in the meantime. Reload the page and try again.',
        confirm: {
            description:
                'The text goes back to how it was on {date}. The current text stays in the history, so you can come back to it.',
            submit: 'Restore',
            title: 'Restore this version?',
        },
        empty: {
            description: 'Every time you save, a version appears here.',
            title: 'No saved versions yet',
        },
        kinds: {
            created: 'Created',
            imported: 'First version',
            removed: 'Removed',
            restored: 'Earlier version restored',
            saved: 'Saved',
        },
        list: 'Versions',
        restore: 'Restore this version',
        restored: 'Restored the version of {date}.',
        savedNow: 'Current saved text',
        saveFirst:
            'Save or discard your changes before restoring an older version.',
        title: 'History',
    },
    leave: {
        description:
            'Your changes stay as a draft in this browser and you can restore them the next time you open this file.',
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
        moveDown: 'Move down',
        moveUp: 'Move up',
        remove: 'Remove from the book…',
        removes: {
            part: '{count, plural, =0 {This part has no chapters.} one {Its chapter leaves the book with it.} other {Its {chapters} chapters leave the book with it.}} No text is deleted.',
            planned:
                'It is only planned, so no text is lost. The entries after it are renumbered.',
            written:
                'Its text stays saved as {file}. The entries after it are renumbered.',
        },
        rename: 'Rename…',
        startWriting: 'Start writing',
        where: {
            after: 'After «{name}».',
            before: 'Before «{name}».',
            endOfPart: 'At the end of «{name}».',
        },
    },
    pdf: {
        empty: {
            description: 'The PDF appears here after the first update.',
            title: 'No PDF yet',
        },
        failed: 'The PDF could not be shown',
        name: 'PDF',
        open: 'Open in the book viewer',
        page: 'Page {page} of {total}',
        preview: 'PDF preview',
        resize: 'Width of the text and the PDF',
        retry: 'Try again',
        updating: 'Updating',
    },
    picker: {
        description:
            'Every chapter and note in book order. Planned ones can be started from here.',
        empty: 'Nothing matches.',
        manifest: 'Contents of the book',
        planned: 'planned',
        removed: 'Removed, with their earlier versions',
        search: 'Find a chapter or a file…',
        settings: 'Book settings',
        startWriting: 'Start writing',
        strays: 'Not in the book',
        title: 'Choose a file to edit',
    },
    search: {
        close: 'Close search',
        label: 'Find in this file',
        next: 'Next match',
        placeholder: 'Find in this file…',
        previous: 'Previous match',
    },
    status: {
        failed: 'Not saved',
        position: 'Line {line}, column {column}',
        saved: 'Saved',
        saving: 'Saving…',
        unchanged: 'No changes',
        unkept: 'Unsaved changes, not kept as a draft',
        unsaved: 'Unsaved changes, kept as a draft in this browser',
        words: '{count, plural, one {{words} word} other {{words} words}}',
    },
    title: 'Editor',
    toolbar: {
        bold: 'Bold',
        bulletList: 'Bulleted list',
        halfSpace: 'Half-space (ZWNJ)',
        heading: 'Section heading',
        history: 'History',
        italic: 'Italic',
        label: 'Editor',
        more: 'More tools',
        numberedList: 'Numbered list',
        pdf: 'PDF beside the text',
        quote: 'Quote',
        redo: 'Redo',
        save: 'Save',
        search: 'Find in this file',
        subheading: 'Subsection heading',
        table: 'Table',
        undo: 'Undo',
    },
};
