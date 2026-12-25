import type { overviewMessages } from '~/lib/i18n/messages/en/overview';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated } from '~/lib/i18n/bidi';
import { unbroken } from '~/lib/i18n/unbroken';

export const dutchOverviewMessages: Translated<typeof overviewMessages> = {
    cards: {
        chapters: 'Hoofdstukken',
        chaptersPlanned: unbroken('{planned} gepland'),
        chaptersWritten: unbroken('{written} geschreven'),
        characters: unbroken('{characters} tekens'),
        neverUpdated: 'Nog niet',
        pages: 'Pagina’s',
        pagesDetail: 'In de huidige PDF',
        updated: 'Laatst bijgewerkt',
        updatedDetail: 'Opslaan vernieuwt de PDF',
        updateFailed: 'De laatste update is mislukt',
        updating: 'Wordt nu bijgewerkt',
        words: 'Woorden',
    },
    chapters: {
        description: 'De paginanummers komen uit de huidige PDF.',
        title: 'Hoofdstukken',
    },
    charts: {
        lengths: 'Woorden per hoofdstuk',
        lengthsDetail: `${unbroken('{words} woorden')} in {chapterCount, plural, one {${unbroken('{chapters} geschreven')} hoofdstuk} other {${unbroken('{chapters} geschreven')} hoofdstukken}}, zonder de notities.`,
        ofBook: '{pages} · {share} van alle woorden',
        openPart: 'Bekijk deze hoofdstukken in de tabel',
        part: '{written} van {totalCount, plural, one {{total} hoofdstuk} other {{total} hoofdstukken}} geschreven, {planned} gepland',
        planned: 'Gepland',
        progress: 'Voortgang per deel',
        progressDetail: `${unbroken('{written} van')} {totalCount, plural, one {${unbroken('{total} hoofdstuk')}} other {${unbroken('{total} hoofdstukken')}}} geschreven.`,
        share: unbroken('{written} van {total}'),
        words: '{wordCount, plural, one {{words} woord} other {{words} woorden}}',
        written: 'Geschreven',
    },
    diagnostics: {
        failed: 'De PDF kon niet worden bijgewerkt',
        failedDetail: 'Het boek toont nog de laatste goede versie.',
        failedFirst: 'Er is nog geen eerdere versie om te tonen.',
        reasons: 'Dit ging er mis:',
        textFault:
            'Door de tekst op deze plek kan de PDF niet worden gemaakt. Open de plek en herstel de laatste wijziging, of zet een eerdere versie terug uit de geschiedenis.',
        textRemark:
            'De PDF kan er hier anders uitzien dan u verwacht. Open de plek en bekijk de tekst.',
        unplacedFault:
            'De PDF kon niet worden gemaakt en de plek in het boek is niet bekend. Vraag de beheerder om naar de details te kijken.',
        unplacedRemark:
            'In de details staat een opmerking over het uiterlijk van de PDF. De plek in het boek is niet bekend.',
    },
    rebuild: {
        built: 'De PDF is bijgewerkt.',
        failed: 'De PDF kon niet worden bijgewerkt. In de lijst op deze pagina staat waarom.',
        failedWithoutReason:
            'De PDF kon niet worden bijgewerkt en de reden is niet bekend. Blijft het misgaan, meld het dan aan de beheerder.',
        label: 'Opnieuw proberen',
    },
    table: {
        actions: 'Acties',
        allParts: 'Alle delen',
        allStates: 'Alle statussen',
        chapter: 'Hoofdstuk',
        edit: 'Bewerken',
        editOf: `Bewerken: ${isolated('{title}')}`,
        empty: 'Nog geen hoofdstukken',
        emptyHint: 'Voeg het eerste hoofdstuk toe met de knop hieronder.',
        lastEdited: 'Laatst bewerkt',
        length: 'Aantal pagina’s',
        moreActions: `Meer acties voor ${isolated('{title}')}`,
        number: 'Nr.',
        pages: 'Pagina’s',
        part: 'Deel',
        search: 'Zoeken in hoofdstukken…',
        sectionCount:
            '{count, plural, one {{sections} paragraaf} other {{sections} paragrafen}}',
        sections: 'Paragrafen',
        startWriting: 'Beginnen met schrijven',
        startWritingOf: `Beginnen met schrijven: ${isolated('{title}')}`,
        state: 'Status',
        title: 'Hoofdstukken',
        withoutPart: 'Buiten de delen',
        words: 'Woorden',
        written: 'Geschreven',
    },
    title: 'Overzicht',
};
