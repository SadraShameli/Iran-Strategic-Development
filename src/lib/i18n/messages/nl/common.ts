import type { commonMessages } from '~/lib/i18n/messages/en/common';
import { dutchProblemMessages } from '~/lib/i18n/messages/nl/problem';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchCommonMessages: Translated<typeof commonMessages> = {
    close: 'Sluiten',
    entry: {
        chapterNumber: 'Hoofdstuk {number}',
        note: 'Notitie',
        partNumber: 'Deel {number}',
        planned: 'Gepland',
    },
    failure: {
        broken: 'Er ging iets mis op de website. Probeer het zo meteen opnieuw. Blijft het misgaan, meld het dan aan de beheerder.',
        details: 'Details',
        notLoaded: 'Dit kon niet worden geladen',
        offline:
            'De website is niet bereikbaar. Controleer uw internetverbinding en probeer het opnieuw.',
        otherMember:
            'Een ander lid is in deze browser ingelogd, dus er is niets gewijzigd. Het lid dat deze pagina opende, kan opnieuw inloggen en het daarna hier nog eens proberen.',
        refused:
            'De website heeft dit niet geaccepteerd. Probeer het opnieuw. Blijft het misgaan, meld het dan aan de beheerder.',
        signedOut:
            'U bent niet meer ingelogd. Log opnieuw in en probeer het hier nog eens.',
        textsSafe: 'Uw teksten zijn veilig; er is niets verloren gegaan.',
        tooLong:
            'Deze tekst is te lang. Maak de tekst korter en probeer het opnieuw.',
    },
    format: {
        dateTime: '{date}, {time}',
        hoursAgo: '{count, plural, other {{value} uur geleden}}',
        justNow: 'zojuist',
        minutesAgo: '{value} min. geleden',
        page: 'p. {page}',
        pages: 'p. {range}',
        percent: '{value}%',
        percentBelow: 'minder dan {value}%',
        range: '{start} t/m {end}',
        secondsAgo: '{value} sec. geleden',
    },
    language: 'Taal',
    loading: 'Bezig met laden',
    missingPart: {
        hint: 'Een deel van deze pagina is niet aangekomen, dus sommige knoppen werken misschien niet. Laad de pagina opnieuw om het nog eens te proberen.',
        reload: 'Opnieuw laden',
    },
    notifications: 'Meldingen',
    opening: 'De pagina wordt geopend',
    problem: dutchProblemMessages,
    sidebar: {
        description: 'Pagina’s van de werkomgeving en de inhoud van het boek.',
        title: 'Zijbalk',
        toggle: 'Zijbalk tonen of verbergen',
    },
    site: {
        description:
            'Een nationaal plan voor de hervorming van het Iraanse onderwijsstelsel, dat als één boek wordt geschreven.',
        name: 'Iran Strategic Development',
        reform: 'Onderwijshervorming',
        share: 'Een kaart van Iran van verbonden punten, met de naam Iran Strategic Development',
    },
    theme: {
        dark: 'Donker',
        light: 'Licht',
        system: 'Systeem',
    },
};
