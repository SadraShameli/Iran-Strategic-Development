import { isolated } from '~/lib/i18n/bidi';

export const searchMessages = {
    blockKinds: {
        all: 'All kinds',
        code: 'Code',
        heading: 'Heading',
        label: 'Kind of text',
        listItem: 'List item',
        paragraph: 'Paragraph',
        quote: 'Quote',
        tableRow: 'Table row',
    },
    label: 'Search the book',
    modes: {
        contains: 'Contains',
        exact: 'Exact',
        label: 'How to search',
        wholeWord: 'Whole word',
    },
    order: {
        bestMatch: 'Best match',
        book: 'Order of the book',
        label: 'Order',
    },
    palette: {
        allChapters: 'Show all {total} chapters and notes',
        chaptersAndNotes: 'Chapters and notes',
        description:
            'Search every page, or jump to a chapter, a note or a page number.',
        empty: 'No chapters yet',
        goTo: 'Go to',
        goToPage: 'Go to page {page}',
        matches: 'In the text of the book',
        pageCount:
            '{count, plural, one {The book has {total} page.} other {The book has {total} pages.}}',
        placeholder: 'Word or page number…',
        searching: 'Searching…',
        seeAll: '{count, plural, one {See {total} result} other {See all {total} results}}',
        suggestions: 'Suggestions',
    },
    placeholder: 'Search the book…',
    results: {
        clear: 'Clear search',
        label: 'Search results',
        noMatchesHint: 'Try fewer words or another spelling.',
        noMatchesNarrowed: 'Search the whole book with Contains to find more.',
        reset: 'Reset filters',
        start: 'Search every word of the book',
        startHint: `Persian spellings match each other: ${isolated('ی')} and ${isolated('ي')}, ${isolated('ک')} and ${isolated('ك')}, a half-space or none, and Persian, Arabic or Latin digits.`,
        total: '{count, plural, one {{total} result} other {{total} results}}',
        unavailable: 'Search is not ready',
    },
    scope: {
        chapter: 'Chapter {number}',
        everywhere: 'All of the book',
        label: 'Search in',
        note: 'Note {number}',
    },
    title: 'Search',
    unavailableHint: 'Search becomes available after the next update.',
};
