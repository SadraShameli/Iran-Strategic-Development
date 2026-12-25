import type { snapshotMessages } from '~/lib/i18n/messages/en/snapshot';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchSnapshotMessages: Translated<typeof snapshotMessages> = {
    empty: {
        missing: 'Nog geen PDF',
        missingHint:
            'De PDF wordt gemaakt van de opgeslagen tekst. Deze pagina wordt vanzelf gevuld.',
        signedOut: 'U bent niet meer ingelogd',
        signedOutHint: 'Log opnieuw in, dan gaat deze pagina vanzelf verder.',
        unreachable: 'Geen verbinding',
        unreachableHint:
            'De website reageert niet. Deze pagina maakt vanzelf opnieuw verbinding.',
    },
    newBook: {
        bookTitle: 'Titel van het boek',
        chapterTitle: 'Titel van het eerste hoofdstuk',
        dialogHint: 'U kunt beide titels later wijzigen.',
        dialogTitle: 'Het boek beginnen',
        hint: 'Geef het boek en het eerste hoofdstuk een titel. Daarna kunt u meteen beginnen met schrijven.',
        start: 'Eerste hoofdstuk beginnen',
        submit: 'Aanmaken en beginnen met schrijven',
        title: 'Er is nog geen boek',
    },
};
