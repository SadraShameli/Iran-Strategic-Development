import type { commonMessages } from '~/lib/i18n/messages/en/common';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchCommonMessages: Translated<typeof commonMessages> = {
    close: 'Sluiten',
    format: {
        hoursAgo: '{value} uur geleden',
        justNow: 'zojuist',
        milliseconds: '{value} ms',
        minutesAgo: '{value} min. geleden',
        page: 'p. {page}',
        pages: 'p. {start}–{end}',
        seconds: '{value} s',
        secondsAgo: '{value} sec. geleden',
    },
    language: 'Taal',
    notifications: 'Meldingen',
    problem: {
        errorHint:
            'Probeer het opnieuw. Blijft het misgaan, kom dan later terug.',
        errorTitle: 'Er is iets misgegaan',
        home: 'Naar de voorpagina',
        missingHint:
            'Misschien is het adres gewijzigd, of heeft de pagina nooit bestaan.',
        missingTitle: 'Deze pagina bestaat niet',
        retry: 'Opnieuw proberen',
    },
    sidebar: {
        description: 'Pagina’s van de werkomgeving en de inhoud van het boek.',
        title: 'Zijbalk',
        toggle: 'Zijbalk tonen of verbergen',
    },
    site: {
        description:
            'Een nationaal plan voor de hervorming van het Iraanse onderwijsstelsel, dat als één boek wordt geschreven.',
        name: 'Iran Strategic Development',
        nameLead: 'Iran Strategic Development',
        nameRest: 'Onderwijshervorming',
    },
    theme: {
        dark: 'Donker',
        label: 'Thema wijzigen',
        light: 'Licht',
        system: 'Systeem',
    },
};
