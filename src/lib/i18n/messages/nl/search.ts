import type { searchMessages } from '~/lib/i18n/messages/en/search';
import type { Translated } from '~/lib/i18n/messages/Translated';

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
    noMatches: 'Geen resultaten voor “<query>{text}</query>”',
    note: 'Notitie',
    palette: {
        chaptersAndNotes: 'Hoofdstukken en notities',
        description:
            'Doorzoek alle pagina’s of ga direct naar een hoofdstuk, notitie of paginanummer.',
        empty: 'Nog geen hoofdstukken.',
        goTo: 'Ga naar',
        goToPage: 'Naar pagina {page}',
        matches: 'Resultaten',
        noMatches: 'Geen resultaten voor “<query>{text}</query>”.',
        placeholder: 'Zoek in het boek of typ een paginanummer…',
        planned: 'Gepland',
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
        showing: '{shown} van {total} resultaten',
        showMore: 'Meer tonen',
        start: 'Zoek op elk woord in het boek',
        startHint:
            'Perzische schrijfwijzen tellen als gelijk: ی en ي, ک en ك, met of zonder halve spatie, en Perzische (۱۲۳), Arabische (١٢٣) of westerse (123) cijfers.',
        total: '{count, plural, one {{total} resultaat} other {{total} resultaten}}',
        unavailable: 'Zoeken is nog niet mogelijk',
    },
    scope: {
        chapter: 'Hoofdstuk {number}',
        everywhere: 'Het hele boek',
        label: 'Bereik',
        note: 'Notitie {number}',
    },
    title: 'Zoeken',
    unavailableHint: 'Na de volgende update kunt u zoeken.',
};
