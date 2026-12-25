import type { researchMessages } from '~/lib/i18n/messages/en/research';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated, leftToRight } from '~/lib/i18n/bidi';

export const dutchResearchMessages: Translated<typeof researchMessages> = {
    archive: {
        failed: 'Het archief kon niet worden geladen',
        label: 'Onderzoeksarchief',
        loading: 'Het archief wordt geladen',
        missing: 'Er zijn nog geen onderzoeksdocumenten',
        missingHint: 'Vraag de beheerder om ze toe te voegen.',
    },
    citation: {
        copied: 'Gekopieerd',
        copy: 'Bronvermelding kopiëren',
        document: `“${isolated('{title}')}”, ${leftToRight('{link}')}`,
        failed: 'De bronvermelding kon niet worden gekopieerd. Selecteer de tekst hier:',
        section: `“${isolated('{title}')}”, paragraaf “${isolated('{section}')}”, ${leftToRight('{link}')}`,
    },
    content: {
        code: 'Code',
        picture: 'Afbeelding niet beschikbaar',
        pictureOf: 'Afbeelding niet beschikbaar: <description></description>',
        scrollTable: 'Schuif opzij om alle kolommen te zien',
        table: 'Tabel',
    },
    documents: {
        allKinds: 'Alle soorten',
        kind: 'Soort',
        partCount:
            '{count, plural, one {{parts} onderdeel} other {{parts} onderdelen}}',
        parts: 'Onderdelen',
        search: 'Zoeken op titel of code…',
        title: 'Titel',
        words: 'Woorden',
    },
    kinds: {
        audit: 'Audits',
        cluster: 'Genummerde clusters',
        clusterAggregate: 'Overzichten van clusters',
        comparative: 'Vergelijkende studies',
        country: 'Landenstudies',
        manuscript: 'Manuscripten',
        protocol: 'Handleidingen en werkregels',
        rc: 'Onderzoeksclusters (RC)',
        topic: 'Themastudies',
        unclassified: 'Niet-ingedeelde documenten',
    },
    reader: {
        back: 'Alle documenten',
        backToResults: 'Zoekresultaten',
        failed: 'Het document kon niet worden geopend',
        label: 'Document',
        loading: 'Het document wordt geladen',
        next: 'Volgend document',
        notFound: 'Document niet gevonden',
        notFoundHint:
            'Het adres klopt niet, of het document heeft nu een andere naam. Zoek het op in de lijst.',
        otherDocuments: 'Vorig en volgend document',
        previous: 'Vorig document',
        words: '{count, plural, one {{words} woord} other {{words} woorden}}',
    },
    search: {
        again: 'Opnieuw zoeken',
        clear: 'Zoekopdracht wissen',
        failed: 'Het zoeken is mislukt',
        label: 'Zoeken in het onderzoeksarchief',
        line: 'Regel {line}',
        matches:
            '{count, plural, one {{matches} resultaat} other {{matches} resultaten}}',
        more: '{count, plural, one {Nog {lines} regel tonen} other {Nog {lines} regels tonen}}',
        noMatchesHint: 'Probeer een andere spelling of minder woorden.',
        noMatchesHintMode:
            'Probeer een andere spelling, minder woorden of de zoekwijze Bevat.',
        partial:
            'Het zoeken duurde te lang, daarom is maar een deel van de documenten doorzocht.',
        placeholder: 'Zoeken in alle documenten…',
        results: 'Zoekresultaten',
        searching: 'De documenten worden doorzocht',
        start: 'Zoeken in de teksten van alle documenten',
        startHint:
            'Vind een woord of zinsdeel in elk document, ongeacht de Perzische spelling.',
        summary:
            '{matchCount, plural, one {{matches} resultaat} other {{matches} resultaten}} in {documentCount, plural, one {{documents} document} other {{documents} documenten}}',
    },
    tabs: {
        documents: 'Documenten',
        search: 'Zoeken in de teksten',
    },
    title: 'Onderzoek',
    toc: {
        headings: 'Koppen',
        label: 'In dit document',
        title: 'In dit document ({count})',
    },
};
