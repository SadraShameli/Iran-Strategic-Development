import type { dashboardMessages } from '~/lib/i18n/messages/en/dashboard';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated } from '~/lib/i18n/bidi';

export const dutchDashboardMessages: Translated<typeof dashboardMessages> = {
    buildStatus: {
        announcement: '{label}. {detail}',
        built: 'Bijgewerkt: {time}',
        builtDetail:
            'De PDF heeft {pageCount, plural, one {{pages} pagina} other {{pages} pagina’s}}.',
        connecting: 'Bezig met verbinden',
        connectingDetail: 'Wachten op de website.',
        failed: 'De PDF kon niet worden bijgewerkt',
        failedBoth:
            '{errorCount, plural, one {{errors} fout} other {{errors} fouten}}, {warningCount, plural, one {{warnings} waarschuwing} other {{warnings} waarschuwingen}}.',
        failedErrors:
            '{errorCount, plural, one {{errors} fout} other {{errors} fouten}}.',
        failedFirst: 'Er is nog geen eerdere versie.',
        failedKept: 'U ziet de laatste goede versie.',
        failedWarnings:
            '{warningCount, plural, one {{warnings} waarschuwing} other {{warnings} waarschuwingen}}.',
        missing: 'Nog geen PDF',
        missingDetail:
            'De PDF verschijnt hier zodra de eerste versie klaar is.',
        noBook: 'Nog geen boek',
        noBookDetail: 'Begin met het eerste hoofdstuk op de overzichtspagina.',
        offline: 'Geen verbinding',
        offlineDetail:
            'De website reageert niet. U ziet de laatst ontvangen versie.',
        offlineFirstDetail:
            'De website reageert niet. Deze pagina maakt vanzelf opnieuw verbinding.',
        reasons: 'Bekijk wat er misging',
        signedOut: 'U bent niet meer ingelogd',
        signedOutDetail: 'Na het inloggen gaat deze pagina vanzelf verder.',
        updating: 'De PDF wordt bijgewerkt',
        updatingDetail: 'Tot die klaar is, ziet u de vorige versie.',
        updatingFirstDetail: 'De eerste versie verschijnt zodra die klaar is.',
    },
    crumbs: {
        chooseChapter: 'Een ander hoofdstuk kiezen',
        choosePart: 'Een ander deel kiezen',
        chooseSection: 'Een andere paragraaf kiezen',
    },
    header: {
        back: 'Terug',
        breadcrumb: 'Pad van deze pagina',
        forward: 'Vooruit',
    },
    navigation: {
        book: 'Boek',
        editor: 'Editor',
        overview: 'Overzicht',
        research: 'Onderzoek',
        search: 'Zoeken',
    },
    navigator: {
        allChapters: 'Alle hoofdstukken',
        chapters: 'Hoofdstukken',
        clearSearch: 'Zoekopdracht wissen',
        close: 'Sluiten',
        description:
            'Kies links een hoofdstuk en rechts een paragraaf, of doorzoek alle koppen, en open uw keuze.',
        headingsFound: 'Gevonden koppen',
        move: 'Navigeren',
        noChapters: 'Nog geen hoofdstukken',
        noChaptersHint:
            'De inhoud verschijnt hier zodra het boek een hoofdstuk heeft.',
        noMatchHint:
            'Probeer minder letters, een andere spelling of een hoofdstuknummer.',
        noSections: 'Geen paragrafen',
        noSectionsHint:
            'Open dit onderdeel om vanaf de eerste pagina te lezen.',
        notWritten: 'Nog niet geschreven',
        notWrittenHint:
            'Dit hoofdstuk is gepland; de pagina’s houden alleen de plaats vrij.',
        open: 'Openen',
        openChapter: 'Hoofdstuk openen',
        openNote: 'Notitie openen',
        openOutline: 'Inhoud boek openen',
        openPart: 'Deel openen',
        openSection: 'Paragraaf openen',
        openSubsection: 'Subparagraaf openen',
        outline: 'Inhoud boek',
        search: 'Zoeken in hoofdstukken en paragrafen',
        searchPlaceholder: 'Zoeken in hoofdstukken en paragrafen…',
        sections: 'Paragrafen',
        switchColumn: 'Andere kolom',
        title: 'Inhoud boek',
    },
    outline: {
        collapseAll: 'Alles inklappen',
        collapseSections: `Paragrafen van ${isolated('{title}')} inklappen`,
        collapseSubsections: `Subparagrafen van ${isolated('{title}')} inklappen`,
        empty: 'Nog geen hoofdstukken',
        expandAll: 'Alles uitklappen',
        expandSections: `Paragrafen van ${isolated('{title}')} uitklappen`,
        expandSubsections: `Subparagrafen van ${isolated('{title}')} uitklappen`,
        moreActions: `Meer acties voor ${isolated('{title}')}`,
        title: 'Inhoud boek',
    },
    resize: {
        hint: 'Sleep om de breedte te wijzigen, dubbelklik om te herstellen',
        label: 'Breedte van de zijbalk',
    },
};
