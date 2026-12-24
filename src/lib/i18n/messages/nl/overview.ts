import type { overviewMessages } from '~/lib/i18n/messages/en/overview';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchOverviewMessages: Translated<typeof overviewMessages> = {
    cards: {
        chapters: 'Hoofdstukken',
        chaptersDetail:
            '{written} geschreven · {planned} gepland · {noteCount, plural, one {{notes} notitie} other {{notes} notities}}',
        characters: '{characters} tekens',
        neverUpdated: 'Nog niet',
        pages: 'Pagina’s',
        pagesDetail: 'Doorlopend genummerd',
        updated: 'Laatst bijgewerkt',
        updatedDetail: 'Na elke keer opslaan',
        updateFailed: 'De laatste update is mislukt',
        words: 'Woorden',
    },
    chapters: {
        description: 'De paginanummers komen uit de huidige PDF.',
        title: 'Hoofdstukken',
    },
    charts: {
        lengths: 'Woorden per hoofdstuk',
        lengthsDetail:
            '{words} woorden in {chapterCount, plural, one {{chapters} geschreven hoofdstuk} other {{chapters} geschreven hoofdstukken}}, zonder de notities.',
        part: '{written} van {totalCount, plural, one {{total} hoofdstuk} other {{total} hoofdstukken}} geschreven, {planned} gepland',
        planned: 'Gepland',
        progress: 'Voortgang per deel',
        progressDetail:
            '{written} van {totalCount, plural, one {{total} hoofdstuk} other {{total} hoofdstukken}} geschreven.',
        share: '{written} van {total}',
        split: '{written} geschreven · {planned} gepland',
        words: '{wordCount, plural, one {{words} woord} other {{words} woorden}}',
        written: 'Geschreven',
    },
    diagnostics: {
        failed: 'De PDF kon niet worden bijgewerkt',
        failedDetail: 'Het boek toont nog de laatste goede versie.',
        reasons: 'Dit ging er mis:',
    },
    rebuild: {
        built: 'De PDF is bijgewerkt.',
        failed: 'De PDF kon niet worden bijgewerkt. In de lijst op deze pagina staat waarom.',
        label: 'Opnieuw proberen',
    },
    table: {
        actions: 'Acties',
        allParts: 'Alle delen',
        allStates: 'Alle statussen',
        chapter: 'Hoofdstuk',
        edit: 'Bewerken',
        empty: 'Nog geen hoofdstukken',
        emptyHint: 'Voeg het eerste hoofdstuk toe met de knop hierboven.',
        lastEdited: 'Laatst bewerkt',
        length: 'Aantal pagina’s',
        moreActions: 'Meer acties voor {title}',
        note: 'Notitie',
        number: 'Nr.',
        pages: 'Pagina’s',
        pageSpan: '{start}–{end}',
        part: 'Deel',
        planned: 'Gepland',
        rebuildFirst: 'Beschikbaar zodra de PDF is bijgewerkt.',
        search: 'Zoeken in hoofdstukken…',
        sections: 'Paragrafen',
        startWriting: 'Beginnen met schrijven',
        state: 'Status',
        title: 'Hoofdstukken',
        withoutPart: 'Buiten de delen',
        words: 'Woorden',
        written: 'Geschreven',
    },
    title: 'Overzicht',
};
