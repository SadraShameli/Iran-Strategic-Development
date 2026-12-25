import { isolated, leftToRight } from '~/lib/i18n/bidi';

export const researchMessages = {
    archive: {
        failed: 'The archive could not be loaded',
        label: 'Research archive',
        loading: 'Loading the archive',
        missing: 'There are no research documents yet',
        missingHint: 'Ask the administrator to add them.',
    },
    citation: {
        copied: 'Copied',
        copy: 'Copy citation',
        document: `“${isolated('{title}')}”, ${leftToRight('{link}')}`,
        failed: 'Could not copy the citation. Select it here:',
        section: `“${isolated('{title}')}”, section “${isolated('{section}')}”, ${leftToRight('{link}')}`,
    },
    content: {
        code: 'Code',
        picture: 'Picture not available',
        pictureOf: 'Picture not available: <description></description>',
        scrollTable: 'Scroll sideways to see every column',
        table: 'Table',
    },
    documents: {
        allKinds: 'All kinds',
        kind: 'Kind',
        partCount: '{count, plural, one {{parts} part} other {{parts} parts}}',
        parts: 'Parts',
        search: 'Search by title or code…',
        title: 'Title',
        words: 'Words',
    },
    kinds: {
        audit: 'Audits',
        cluster: 'Numbered clusters',
        clusterAggregate: 'Overviews of clusters',
        comparative: 'Comparative studies',
        country: 'Country studies',
        manuscript: 'Manuscripts',
        protocol: 'Guides and working rules',
        rc: 'Research clusters (RC)',
        topic: 'Topic studies',
        unclassified: 'Unclassified documents',
    },
    reader: {
        back: 'All documents',
        backToResults: 'Search results',
        failed: 'The document could not be opened',
        label: 'Document',
        loading: 'Loading the document',
        next: 'Next document',
        notFound: 'Document not found',
        notFoundHint:
            'The address is wrong, or the document has another name now. Look it up in the list.',
        otherDocuments: 'Previous and next document',
        previous: 'Previous document',
        words: '{count, plural, one {{words} word} other {{words} words}}',
    },
    search: {
        again: 'Search again',
        clear: 'Clear search',
        failed: 'The search failed',
        label: 'Search the research archive',
        line: 'Line {line}',
        matches:
            '{count, plural, one {{matches} match} other {{matches} matches}}',
        more: '{count, plural, one {Show {lines} more line} other {Show {lines} more lines}}',
        noMatchesHint: 'Try another spelling or fewer words.',
        noMatchesHintMode:
            'Try another spelling or fewer words, or search with Contains.',
        partial:
            'The search took too long, so only a part of the documents was searched.',
        placeholder: 'Search every document…',
        results: 'Search results',
        searching: 'Searching the documents',
        start: 'Search in the texts of all documents',
        startHint:
            'Find a word or phrase in every document, however it is spelled in Persian.',
        summary:
            '{matchCount, plural, one {{matches} match} other {{matches} matches}} in {documentCount, plural, one {{documents} document} other {{documents} documents}}',
    },
    tabs: {
        documents: 'Documents',
        search: 'Search in the texts',
    },
    title: 'Research',
    toc: {
        headings: 'Headings',
        label: 'In this document',
        title: 'In this document ({count})',
    },
};
