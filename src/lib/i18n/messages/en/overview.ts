import { isolated } from '~/lib/i18n/bidi';
import { unbroken } from '~/lib/i18n/unbroken';

export const overviewMessages = {
    cards: {
        chapters: 'Chapters',
        chaptersPlanned: unbroken('{planned} planned'),
        chaptersWritten: unbroken('{written} written'),
        characters: unbroken('{characters} characters'),
        neverUpdated: 'Not yet',
        pages: 'Pages',
        pagesDetail: 'In the current PDF',
        updated: 'Last updated',
        updatedDetail: 'Saving renews the PDF',
        updateFailed: 'The last update failed',
        updating: 'Being updated now',
        words: 'Words',
    },
    chapters: {
        description: 'Page numbers come from the current PDF.',
        title: 'Chapters',
    },
    charts: {
        lengths: 'Words per chapter',
        lengthsDetail: `${unbroken('{words} words')} in {chapterCount, plural, one {${unbroken('{chapters} written')} chapter} other {${unbroken('{chapters} written')} chapters}}, without the notes.`,
        ofBook: '{pages} · {share} of all words',
        openPart: 'See these chapters in the table',
        part: '{written} of {totalCount, plural, one {{total} chapter} other {{total} chapters}} written, {planned} planned',
        planned: 'Planned',
        progress: 'Progress per part',
        progressDetail: `${unbroken('{written} of')} {totalCount, plural, one {${unbroken('{total} chapter')}} other {${unbroken('{total} chapters')}}} written.`,
        share: unbroken('{written} of {total}'),
        words: '{wordCount, plural, one {{words} word} other {{words} words}}',
        written: 'Written',
    },
    diagnostics: {
        failed: 'The PDF could not be updated',
        failedDetail: 'The book still shows the last good version.',
        failedFirst: 'There is no earlier version to show yet.',
        reasons: 'This is what went wrong:',
        textFault:
            'The PDF cannot be made because of the text in this place. Open it and correct the last change, or restore an earlier version from the history.',
        textRemark:
            'The PDF may look different here than you expect. Open this place and look at the text.',
        unplacedFault:
            'The PDF could not be made, and the place in the book is not known. Ask the administrator to look at the details.',
        unplacedRemark:
            'The details have a remark about the look of the PDF. The place in the book is not known.',
    },
    rebuild: {
        built: 'The PDF is up to date.',
        failed: 'The PDF could not be updated. The list on this page says why.',
        failedWithoutReason:
            'The PDF could not be updated, and the reason is not known. If it keeps happening, tell the administrator.',
        label: 'Try again',
    },
    table: {
        actions: 'Actions',
        allParts: 'All parts',
        allStates: 'All states',
        chapter: 'Chapter',
        edit: 'Edit',
        editOf: `Edit ${isolated('{title}')}`,
        empty: 'No chapters yet',
        emptyHint: 'Add the first chapter with the button below.',
        lastEdited: 'Last edited',
        length: 'Page count',
        moreActions: `More actions for ${isolated('{title}')}`,
        number: '#',
        pages: 'Pages',
        part: 'Part',
        search: 'Search chapters…',
        sectionCount:
            '{count, plural, one {{sections} section} other {{sections} sections}}',
        sections: 'Sections',
        startWriting: 'Start writing',
        startWritingOf: `Start writing ${isolated('{title}')}`,
        state: 'State',
        title: 'Chapters',
        withoutPart: 'Outside the parts',
        words: 'Words',
        written: 'Written',
    },
    title: 'Overview',
};
