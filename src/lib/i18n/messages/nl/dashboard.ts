import type { dashboardMessages } from '~/lib/i18n/messages/en/dashboard';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchDashboardMessages: Translated<typeof dashboardMessages> = {
    buildStatus: {
        announcement: '{label}. {detail}',
        built: 'Bijgewerkt: {time}',
        builtDetail:
            'De PDF heeft {pageCount, plural, one {{pages} pagina} other {{pages} pagina’s}}.',
        connecting: 'Bezig met verbinden',
        connectingDetail: 'Wachten op de server.',
        failed: 'De PDF kon niet worden bijgewerkt',
        failedDetail:
            '{errorCount, plural, one {{errors} fout} other {{errors} fouten}}, {warningCount, plural, one {{warnings} waarschuwing} other {{warnings} waarschuwingen}}. U ziet de laatste goede versie.',
        missing: 'Nog geen PDF',
        missingDetail:
            'De PDF verschijnt hier zodra de eerste versie klaar is.',
        offline: 'Offline',
        offlineDetail:
            'De server reageert niet. U ziet de laatst ontvangen versie.',
        signedOut: 'U bent niet meer ingelogd',
        signedOutDetail: 'Log opnieuw in via een nieuw tabblad.',
    },
    crumbs: {
        chooseChapter: 'Een ander hoofdstuk kiezen',
        choosePart: 'Een ander deel kiezen',
        chooseSection: 'Een andere paragraaf kiezen',
    },
    header: {
        back: 'Terug',
        breadcrumb: 'kruimelpad',
        forward: 'Vooruit',
        toggleSidebar: 'Zijbalk tonen of verbergen',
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
        noMatch: 'Geen kop gevonden',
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
        openOutline: 'De inhoud van het boek openen',
        openPart: 'Deel openen',
        openSection: 'Paragraaf openen',
        openSubsection: 'Subparagraaf openen',
        outline: 'Inhoud',
        search: 'Zoeken in hoofdstukken en paragrafen',
        searchPlaceholder: 'Zoeken in hoofdstukken en paragrafen…',
        sections: 'Paragrafen',
        switchColumn: 'Andere kolom',
        title: 'Inhoud van het boek',
    },
    outline: {
        collapseAll: 'Alles inklappen',
        collapseSections: 'Paragrafen van {title} inklappen',
        collapseSubsections: 'Subparagrafen van {title} inklappen',
        expandAll: 'Alles uitklappen',
        expandSections: 'Paragrafen van {title} uitklappen',
        expandSubsections: 'Subparagrafen van {title} uitklappen',
        moreActions: 'Meer acties voor {title}',
        note: 'Notitie',
        planned: 'Gepland',
        title: 'Inhoud',
    },
    resize: {
        hint: 'Sleep om de breedte te wijzigen, dubbelklik om te herstellen',
        label: 'Breedte van de zijbalk',
    },
};
