import { isolated } from '~/lib/i18n/bidi';

export const dashboardMessages = {
    buildStatus: {
        announcement: '{label}. {detail}',
        built: 'Updated {time}',
        builtDetail:
            'The PDF has {pageCount, plural, one {{pages} page} other {{pages} pages}}.',
        connecting: 'Connecting',
        connectingDetail: 'Waiting for the website.',
        failed: 'The PDF could not be updated',
        failedBoth:
            '{errorCount, plural, one {{errors} error} other {{errors} errors}}, {warningCount, plural, one {{warnings} warning} other {{warnings} warnings}}.',
        failedErrors:
            '{errorCount, plural, one {{errors} error} other {{errors} errors}}.',
        failedFirst: 'There is no earlier version yet.',
        failedKept: 'Showing the last good version.',
        failedWarnings:
            '{warningCount, plural, one {{warnings} warning} other {{warnings} warnings}}.',
        missing: 'No PDF yet',
        missingDetail: 'It appears here once the first version is ready.',
        noBook: 'No book yet',
        noBookDetail: 'Start with the first chapter on the overview page.',
        offline: 'No connection',
        offlineDetail:
            'The website is not responding. Showing the last version received.',
        offlineFirstDetail:
            'The website is not responding. This page reconnects by itself.',
        reasons: 'Show what went wrong',
        signedOut: 'Your login has ended',
        signedOutDetail: 'After you log in, this page continues by itself.',
        updating: 'The PDF is being updated',
        updatingDetail: 'Until it is ready, you see the previous version.',
        updatingFirstDetail:
            'The first version appears as soon as it is ready.',
    },

    crumbs: {
        chooseChapter: 'Choose another chapter',
        choosePart: 'Choose another part',
        chooseSection: 'Choose another section',
    },
    header: {
        back: 'Back',
        breadcrumb: 'Path of this page',
        forward: 'Forward',
    },
    navigation: {
        book: 'Book',
        editor: 'Editor',
        overview: 'Overview',
        research: 'Research',
        search: 'Search',
    },
    navigator: {
        allChapters: 'All chapters',
        chapters: 'Chapters',
        clearSearch: 'Clear search',
        close: 'Close',
        description:
            'Choose a chapter on the left and a section on the right, or search every heading, then open it.',
        headingsFound: 'Matching headings',
        move: 'Move',
        noChapters: 'No chapters yet',
        noChaptersHint:
            'The outline appears here as soon as the book has a chapter.',
        noMatchHint:
            'Try fewer letters, another spelling, or a chapter number.',
        noSections: 'No sections',
        noSectionsHint: 'Open it to read from its first page.',
        notWritten: 'Not written yet',
        notWrittenHint: 'This chapter is planned; its pages are placeholders.',
        open: 'Open',
        openChapter: 'Open chapter',
        openNote: 'Open note',
        openOutline: 'Open the outline',
        openPart: 'Open part',
        openSection: 'Open section',
        openSubsection: 'Open subsection',
        outline: 'Outline',
        search: 'Search chapters and sections',
        searchPlaceholder: 'Search chapters and sections…',
        sections: 'Sections',
        switchColumn: 'Switch column',
        title: 'Outline',
    },
    outline: {
        collapseAll: 'Collapse all',
        collapseSections: `Collapse sections of ${isolated('{title}')}`,
        collapseSubsections: `Collapse subsections of ${isolated('{title}')}`,
        empty: 'No chapters yet',
        expandAll: 'Expand all',
        expandSections: `Expand sections of ${isolated('{title}')}`,
        expandSubsections: `Expand subsections of ${isolated('{title}')}`,
        moreActions: `More actions for ${isolated('{title}')}`,
        title: 'Outline',
    },
    resize: {
        hint: 'Drag to resize, double-click to reset',
        label: 'Sidebar width',
    },
};
