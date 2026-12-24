export const researchMessages = {
    archive: {
        failed: 'The archive could not be loaded',
        failedHint: 'Check your connection, then try again.',
        label: 'Research archive',
        loading: 'Loading the archive',
        missing: 'The archive is not imported yet',
        missingHint: 'Ask the administrator to import the documents.',
        tryAgain: 'Try again',
    },
    citation: {
        copied: 'Citation copied',
        copy: 'Copy citation',
        failed: 'Could not copy the citation',
    },
    documents: {
        allKinds: 'All kinds',
        kind: 'Kind',
        parts: 'Parts',
        search: 'Search titles and ids…',
        title: 'Title',
        words: 'Words',
    },
    kinds: {
        audit: 'Audits',
        cluster: 'Clusters',
        clusterAggregate: 'Cluster aggregates',
        comparative: 'Comparative dossiers',
        country: 'Country studies',
        manuscript: 'Manuscripts',
        protocol: 'Protocols',
        rc: 'RC dossiers',
        topic: 'Topic studies',
        unclassified: 'Unclassified documents',
    },
    reader: {
        choose: 'Choose a research document',
        chooseHint:
            'Pick a document in the archive, or search every document at once.',
        failed: 'Something went wrong',
        failedHint: 'The document could not be loaded.',
        label: 'Document',
        loading: 'Loading the document',
        notFound: 'Document not found',
        notFoundHint:
            'There is no research document <path>{id}</path>. It may have been renamed by the last import.',
        words: '{count, plural, one {{words} word} other {{words} words}}',
    },
    search: {
        clear: 'Clear the search',
        failed: 'The search failed',
        label: 'Search the research archive',
        line: 'Line {line}',
        more: '{count} more in this document',
        noMatches: 'No matches',
        noMatchesHint:
            'Try another spelling, fewer words or the Contains mode.',
        placeholder: 'Search every document…',
        results: 'Search results',
        start: 'Search the research archive',
        startHint:
            'Find a word or phrase in every imported document, across Persian spellings.',
        stoppedEarly: '{summary} · stopped early, narrow the search',
        summary:
            '{matchCount, plural, one {{matches} match} other {{matches} matches}} in {documentCount, plural, one {{documents} document} other {{documents} documents}} · {elapsed} ms',
    },
    tabs: {
        browse: 'Browse',
        search: 'Search',
    },
    title: 'Research',
    toc: {
        headings: 'Headings',
        label: 'Contents',
        title: 'Contents · {count}',
    },
    tree: {
        clear: 'Clear the filter',
        filter: 'Filter documents',
        filtered: '{shown} of {total} documents',
        noMatches: 'No document matches',
        noMatchesHint: 'Try another word from the title.',
        placeholder: 'Filter by title or id…',
        summary:
            '{documentCount, plural, one {{documents} document} other {{documents} documents}} in {kindCount, plural, one {{kinds} kind} other {{kinds} kinds}}',
    },
};
