import type { researchMessages } from '~/lib/i18n/messages/en/research';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchResearchMessages: Translated<typeof researchMessages> = {
    archive: {
        failed: 'Het archief kon niet worden geladen',
        failedHint: 'Controleer uw verbinding en probeer het opnieuw.',
        label: 'Onderzoeksarchief',
        loading: 'Het archief wordt geladen',
        missing: 'Het archief is nog niet geïmporteerd',
        missingHint: 'Vraag de beheerder om de documenten te importeren.',
        tryAgain: 'Opnieuw proberen',
    },
    citation: {
        copied: 'Bronvermelding gekopieerd',
        copy: 'Bronvermelding kopiëren',
        failed: 'De bronvermelding kon niet worden gekopieerd',
    },
    documents: {
        allKinds: 'Alle soorten',
        kind: 'Soort',
        parts: 'Onderdelen',
        search: 'Zoeken op titel of id…',
        title: 'Titel',
        words: 'Woorden',
    },
    kinds: {
        audit: 'Audits',
        cluster: 'Clusters',
        clusterAggregate: 'Samengevoegde clusters',
        comparative: 'Vergelijkende dossiers',
        country: 'Landenstudies',
        manuscript: 'Manuscripten',
        protocol: 'Protocollen',
        rc: 'RC-dossiers',
        topic: 'Themastudies',
        unclassified: 'Niet-ingedeelde documenten',
    },
    reader: {
        choose: 'Kies een onderzoeksdocument',
        chooseHint:
            'Kies een document in het archief of zoek in alle documenten tegelijk.',
        failed: 'Er is iets misgegaan',
        failedHint: 'Het document kon niet worden geladen.',
        label: 'Document',
        loading: 'Het document wordt geladen',
        notFound: 'Document niet gevonden',
        notFoundHint:
            'Er is geen onderzoeksdocument <path>{id}</path>. Misschien heeft het bij de laatste import een andere naam gekregen.',
        words: '{count, plural, one {{words} woord} other {{words} woorden}}',
    },
    search: {
        clear: 'Zoekopdracht wissen',
        failed: 'Het zoeken is mislukt',
        label: 'Zoeken in het onderzoeksarchief',
        line: 'Regel {line}',
        more: 'Nog {count} in dit document',
        noMatches: 'Geen resultaten',
        noMatchesHint:
            'Probeer een andere spelling, minder woorden of de zoekwijze Bevat.',
        placeholder: 'Zoeken in alle documenten…',
        results: 'Zoekresultaten',
        start: 'Zoeken in het onderzoeksarchief',
        startHint:
            'Vind een woord of zinsdeel in alle geïmporteerde documenten, ongeacht de Perzische spelling.',
        stoppedEarly:
            '{summary} · voortijdig gestopt, maak de zoekopdracht specifieker',
        summary:
            '{matchCount, plural, one {{matches} resultaat} other {{matches} resultaten}} in {documentCount, plural, one {{documents} document} other {{documents} documenten}} · {elapsed} ms',
    },
    tabs: {
        browse: 'Bladeren',
        search: 'Zoeken',
    },
    title: 'Onderzoek',
    toc: {
        headings: 'Koppen',
        label: 'Inhoud',
        title: 'Inhoud · {count}',
    },
    tree: {
        clear: 'Filter wissen',
        filter: 'Documenten filteren',
        filtered: '{shown} van {total} documenten',
        noMatches: 'Geen document gevonden',
        noMatchesHint: 'Probeer een ander woord uit de titel.',
        placeholder: 'Filteren op titel of id…',
        summary:
            '{documentCount, plural, one {{documents} document} other {{documents} documenten}} in {kindCount, plural, one {{kinds} soort} other {{kinds} soorten}}',
    },
};
