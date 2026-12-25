import type { searchMessages } from '~/lib/i18n/messages/en/search';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated } from '~/lib/i18n/bidi';

export const dutchSearchMessages: Translated<typeof searchMessages> = {
    blockKinds: {
        all: 'Alle soorten',
        code: 'Code',
        heading: 'Kop',
        label: 'Soort tekst',
        listItem: 'Lijstitem',
        paragraph: 'Alinea',
        quote: 'Citaat',
        tableRow: 'Tabelrij',
    },
    label: 'Zoeken in het boek',
    modes: {
        contains: 'Bevat',
        exact: 'Exact',
        label: 'Zoekwijze',
        wholeWord: 'Heel woord',
    },
    order: {
        bestMatch: 'Beste overeenkomst',
        book: 'Volgorde van het boek',
        label: 'Volgorde',
    },
    palette: {
        allChapters: 'Alle {total} hoofdstukken en notities tonen',
        chaptersAndNotes: 'Hoofdstukken en notities',
        description:
            'Doorzoek alle pagina’s of ga direct naar een hoofdstuk, notitie of paginanummer.',
        empty: 'Nog geen hoofdstukken',
        goTo: 'Ga naar',
        goToPage: 'Naar pagina {page}',
        matches: 'In de tekst van het boek',
        pageCount:
            '{count, plural, one {Het boek heeft {total} pagina.} other {Het boek heeft {total} pagina’s.}}',
        placeholder: 'Woord of pagina…',
        searching: 'Bezig met zoeken…',
        seeAll: '{count, plural, one {{total} resultaat bekijken} other {Alle {total} resultaten bekijken}}',
        suggestions: 'Suggesties',
    },
    placeholder: 'Zoeken in het boek…',
    results: {
        clear: 'Zoekopdracht wissen',
        label: 'Zoekresultaten',
        noMatchesHint: 'Probeer minder woorden of een andere spelling.',
        noMatchesNarrowed: 'Zoek in het hele boek met Bevat om meer te vinden.',
        reset: 'Filters wissen',
        start: 'Zoek op elk woord in het boek',
        startHint: `Perzische schrijfwijzen tellen als gelijk: ${isolated('ی')} en ${isolated('ي')}, ${isolated('ک')} en ${isolated('ك')}, met of zonder halve spatie, en Perzische (${isolated('۴۵۶')}), Arabische (${isolated('٤٥٦')}) of westerse (456) cijfers.`,
        total: '{count, plural, one {{total} resultaat} other {{total} resultaten}}',
        unavailable: 'Zoeken is nog niet mogelijk',
    },
    scope: {
        chapter: 'Hoofdstuk {number}',
        everywhere: 'Het hele boek',
        label: 'Zoeken in',
        note: 'Notitie {number}',
    },
    title: 'Zoeken',
    unavailableHint: 'Na de volgende update kunt u zoeken.',
};
