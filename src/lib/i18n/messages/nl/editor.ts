import { isolated } from '~/lib/i18n/bidi';
import type { editorMessages } from '~/lib/i18n/messages/en/editor';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchEditorMessages: Translated<typeof editorMessages> = {
    addEntry: {
        action: 'Toevoegen',
        atEndOfBook: 'Aan het einde van het boek.',
    },
    codeMirror: {
        chapterText: 'Tekst van het hoofdstuk',
        currentMatch: 'huidig resultaat',
        onLine: 'op regel',
        replacedMatches: '$ keer vervangen',
        replacedOnLine: 'vervangen op regel $',
        selectionDeleted: 'Selectie verwijderd',
    },
    conflict: {
        back: 'Terug naar mijn tekst',
        backMeaning:
            'Er wordt nog niets opgeslagen. Als u weer opslaat, krijgt u deze vraag opnieuw.',
        changed: {
            description:
                'De opgeslagen tekst is gewijzigd terwijl u schreef. Wat u schreef, is nog niet opgeslagen.',
            keepMine: 'Mijn versie behouden',
            keepMineMeaning:
                'Uw tekst wordt opgeslagen. De andere versie blijft in de geschiedenis staan.',
            takeTheirs: 'De opgeslagen versie gebruiken',
            takeTheirsMeaning:
                'De wijzigingen die u niet hebt opgeslagen, gaan verloren.',
            title: 'Deze tekst is gewijzigd',
        },
        compare: 'Vergelijken',
        compareMeaning: 'Bekijk eerst de verschillen en kies daarna.',
        deleted: {
            description: 'Deze tekst is verwijderd terwijl u schreef.',
            keepMine: 'Mijn tekst opnieuw opslaan',
            keepMineMeaning:
                'De tekst wordt opnieuw aangemaakt met wat u schreef.',
            takeTheirs: 'De tekst sluiten',
            takeTheirsMeaning:
                'De tekst blijft verwijderd. Wat u schreef, blijft als concept in deze browser.',
            title: 'Deze tekst is verwijderd',
        },
        hideDifferences: 'Terug naar de keuzes',
        mine: 'Uw versie',
        notSaved: 'Uw versie is niet opgeslagen, maar staat hier nog.',
        saved: 'Opgeslagen versie',
    },
    diff: {
        added: '{added, plural, one {{addedLines} regel toegevoegd} other {{addedLines} regels toegevoegd}}',
        addedAndRemoved:
            '{added, plural, one {{addedLines} regel toegevoegd} other {{addedLines} regels toegevoegd}}, {removed, plural, other {{removedLines} verwijderd}}',
        hidden: '{count, plural, one {{lines} ongewijzigde regel} other {{lines} ongewijzigde regels}}',
        inline: 'In één kolom',
        label: 'Verschillen',
        layout: 'Weergave',
        onlyEmpty: 'Alleen lege regels gewijzigd',
        removed:
            '{removed, plural, one {{removedLines} regel verwijderd} other {{removedLines} regels verwijderd}}',
        same: 'Geen verschillen.',
        sideBySide: 'Naast elkaar',
    },
    draft: {
        chooseFirst:
            'Kies eerst Terugzetten of Weggooien voor de bewaarde wijzigingen voordat u opslaat.',
        description:
            'Bewaard: {when}. Kies Terugzetten om ermee verder te gaan, of Weggooien om de opgeslagen tekst te gebruiken.',
        discard: 'Weggooien',
        discardQuestion: {
            description:
                'Deze wijzigingen zijn nooit opgeslagen. Als u ze weggooit, kan niemand ze terughalen.',
            keep: 'Bewaren',
            submit: 'Weggooien',
            title: 'De bewaarde wijzigingen weggooien?',
        },
        forOther:
            'Een ander lid heeft in deze browser niet-opgeslagen wijzigingen in deze tekst. Ze blijven voor dat lid bewaard en worden hier niet getoond.',
        leave: 'Laten staan',
        missing:
            'Bewaard: {when}. Als u ze terugzet en opslaat, wordt de tekst opnieuw aangemaakt.',
        others: '{count, plural, one {Er is ook nog één ouder concept van deze tekst bewaard.} other {Er zijn ook nog {drafts} oudere concepten van deze tekst bewaard.}} U ziet het volgende concept als u dit concept weggooit of de tekst opnieuw opent.',
        restore: 'Terugzetten',
        stale: 'De tekst is opnieuw opgeslagen nadat deze wijzigingen zijn bewaard. Als u ze terugzet, wordt u bij het opslaan eerst gevraagd de twee versies te vergelijken.',
        title: 'Niet-opgeslagen wijzigingen zijn in deze browser bewaard',
        unsigned:
            'Het is niet bekend wie deze wijzigingen heeft geschreven. Zet ze alleen terug als ze van u zijn. Laat ze anders staan voor het lid dat ze schreef.',
        unsignedTitle:
            'Niet-opgeslagen wijzigingen zonder naam zijn in deze browser bewaard',
    },
    edits: {
        added: `“${isolated('{title}')}” is aan het boek toegevoegd.`,
        moved: `“${isolated('{name}')}” is verplaatst.`,
        outlineFollows:
            'De nieuwe titel staat over een ogenblik ook in de inhoud van het boek.',
        putBack: `“${isolated('{title}')}” staat weer in het boek.`,
        rebuildFirst:
            'Het boek wordt bijgewerkt. Over een ogenblik kan dit weer.',
        reload: 'Opnieuw laden',
        removed: `“${isolated('{name}')}” is uit het boek gehaald.`,
        renamed: 'De naam is gewijzigd.',
        started: 'U kunt in de nieuwe tekst gaan schrijven.',
        undo: 'Ongedaan maken',
        undone: 'Ongedaan gemaakt. Het boek is weer zoals daarvoor.',
        unsaved:
            'De tekst heeft wijzigingen die nog niet zijn opgeslagen. Open de tekst, sla de wijzigingen op en probeer het dan opnieuw.',
        updateFailed:
            'Het bijwerken van het boek is mislukt. Daarom kan de volgorde nu niet worden gewijzigd. Op het overzicht staat wat er mis is.',
    },
    entry: {
        cancel: 'Annuleren',
        gone: 'Dit onderdeel staat niet meer in het boek: het is eruit gehaald of heeft een andere naam gekregen terwijl dit venster openstond.',
        goOn: 'Verdergaan',
        insert: {
            addAtEnd: 'In plaats daarvan aan het einde toevoegen',
            submit: 'Toevoegen',
            title: 'Aan het boek toevoegen',
            write: 'Nu beginnen met schrijven',
            writeHint:
                'Anders wordt het alleen aangekondigd in de inhoud van het boek.',
        },
        kind: 'Soort',
        kinds: {
            chapter: 'Hoofdstuk',
            note: 'Notitie',
            part: 'Deel',
        },
        label: 'Naam boven de titel',
        labelExample: `Bijvoorbeeld “${isolated('یادداشت باغبان')}”. Een notitie heeft deze naam in plaats van een hoofdstuknummer.`,
        labelNeeded: 'Schrijf eerst de naam van de notitie.',
        move: {
            description:
                'Kies de nieuwe plaats. De nummers van de hoofdstukken veranderen mee.',
            submit: 'Verplaatsen',
            title: `“${isolated('{name}')}” verplaatsen`,
        },
        outdated:
            'Het boek is gewijzigd terwijl dit venster openstond. Er is niets verloren: wat u hebt ingevuld, staat er nog.',
        putBack: {
            description:
                'De tekst komt terug zoals hij is. Latere wijzigingen in het boek blijven staan.',
            submit: 'Terugzetten',
            title: `“${isolated('{name}')}” terugzetten in het boek`,
        },
        remove: {
            submit: 'Uit het boek halen',
            title: `“${isolated('{name}')}” uit het boek halen?`,
        },
        rename: {
            submit: 'Naam wijzigen',
            title: 'Naam wijzigen',
            writesHeading:
                'De nieuwe titel vervangt ook de kop boven de tekst. De rest van de tekst verandert niet.',
            writesManifest:
                'De nieuwe naam verschijnt in de inhoud van het boek.',
        },
        start: {
            description:
                'Er komt een eigen pagina met deze titel en de editor gaat open. Vanaf dan telt dit als een geschreven onderdeel van het boek.',
            title: `Beginnen met schrijven aan “${isolated('{name}')}”?`,
        },
        title: 'Titel',
        titleNeeded: 'Schrijf eerst een titel.',
        translations: {
            dutch: 'Nederlands',
            english: 'Engels',
            hint: 'De Engelse en de Nederlandse pagina’s tonen deze. Blijft er één leeg, dan tonen ze de Persische titel.',
            label: 'Deze naam in andere talen (optioneel)',
            title: 'De titel in andere talen (optioneel)',
        },
        typed: {
            description:
                'Wat u in dit venster hebt getypt, is niet opgeslagen.',
            keep: 'Verder typen',
            submit: 'Weggooien',
            title: 'Weggooien wat u hebt getypt?',
        },
        waiting: 'Nieuwste versie ophalen…',
    },
    file: {
        chooseAnother: 'Een andere tekst kiezen',
        failed: 'De tekst kon niet worden geopend',
        hasDraft:
            'Uw niet-opgeslagen wijzigingen in deze tekst zijn in deze browser bewaard. U kunt ze terugzetten zodra de tekst opent.',
        missing: 'Deze tekst bestaat niet',
        notKept:
            'Deze browser kan geen concept van uw wijzigingen bewaren, omdat de opslagruimte vol of geblokkeerd is. Sla op voordat u deze pagina sluit.',
        notSaved:
            'De tekst is niet opgeslagen, maar wat u schreef, staat nog op deze pagina.',
        otherMember:
            'Een ander lid is in deze browser ingelogd, dus op deze pagina kan nu niets worden opgeslagen. De tekst hier is van het lid dat de pagina opende. Dat lid kan in een ander tabblad opnieuw inloggen en daarna hier opslaan.',
        signedOut:
            'U bent niet meer ingelogd, dus er kan nu niets worden opgeslagen. Uw tekst staat nog op deze pagina. Log opnieuw in en sla hier op.',
        untouched: 'Er is niets veranderd aan uw opgeslagen tekst.',
    },
    goToLine: {
        close: 'Sluiten',
        label: 'Naar regel gaan',
        submit: 'Ga',
        total: 'van {total}',
    },
    history: {
        all: 'Alle versies',
        byline: `${isolated('{date}')} · ${isolated('{author}')}`,
        cancel: 'Annuleren',
        changed:
            'Er is niets teruggezet: de tekst is zojuist opnieuw opgeslagen. Dit is de vergelijking met de nieuwste tekst. U kunt opnieuw terugzetten.',
        confirm: {
            description:
                'De tekst wordt weer zoals op {date}. De huidige tekst blijft in de geschiedenis staan, zodat u ernaar terug kunt.',
            submit: 'Terugzetten',
            title: 'Deze versie terugzetten?',
        },
        current: 'Huidige tekst',
        description: 'Alle opgeslagen versies van deze tekst',
        empty: {
            description: 'Elke keer dat u opslaat, verschijnt hier een versie.',
            title: 'Nog geen opgeslagen versies',
        },
        excerpt: `“<quote>${isolated('{text}')}</quote>”`,
        gone: 'Er is niets teruggezet: deze tekst is intussen verwijderd. U kunt deze versie nog terughalen: kies opnieuw “Deze versie terugzetten”.',
        isCurrent:
            'Dit is de huidige tekst. Hieronder ziet u wat er sinds de vorige versie is gewijzigd.',
        isRemoved:
            'De tekst is hier verwijderd, dus er valt niets terug te zetten. Kies een oudere versie.',
        isSame: 'Deze versie is gelijk aan de huidige tekst, dus er valt niets terug te zetten.',
        kinds: {
            created: 'Aangemaakt',
            imported: 'Oorspronkelijke tekst',
            removed: 'Verwijderd',
            restored: 'Eerdere versie teruggezet',
            saved: 'Opgeslagen',
        },
        list: 'Versies',
        noAuthor: 'schrijver onbekend',
        older: 'Oudere versies tonen',
        onlyVersion:
            'Dit is de huidige tekst. Er is geen oudere versie om mee te vergelijken.',
        restore: 'Deze versie terugzetten',
        restored: 'De versie van {date} is teruggezet.',
        savedNow: 'Nieuw: huidige tekst',
        saveFirst:
            'Sla eerst uw wijzigingen op. Daarna kunt u een oudere versie terugzetten.',
        title: 'Geschiedenis',
        versionOf: 'Oud: {date}',
    },
    leave: {
        description:
            'Uw wijzigingen blijven als concept in deze browser staan en u kunt ze terugzetten als u deze tekst weer opent.',
        notKept:
            'Deze browser kon uw wijzigingen niet als concept bewaren. Als u nu weggaat, zijn ze verloren. Blijf hier en sla ze eerst op.',
        stay: 'Verder bewerken',
        submit: 'Weggaan',
        title: 'Weggaan zonder op te slaan?',
    },
    menu: {
        addAfter: 'Hierna toevoegen…',
        addBefore: 'Hiervoor toevoegen…',
        addToPart: 'Een hoofdstuk aan dit deel toevoegen…',
        edit: 'Bewerken',
        move: 'Verplaatsen naar…',
        moveDown: 'Omlaag',
        moveUp: 'Omhoog',
        remove: 'Uit het boek halen…',
        removes: {
            part: [
                '{count, plural, =0 {Dit deel heeft geen hoofdstukken.} one {Het hoofdstuk in dit deel verdwijnt ook uit het boek.} other {De {chapters} hoofdstukken in dit deel verdwijnen ook uit het boek.}} {written, plural, =0 {} other {Er wordt geen tekst gewist: geschreven hoofdstukken blijven in de editor onder “Niet in het boek” staan en u kunt ze daar terugzetten. }}{planned, plural, =0 {De naam van het deel wordt niet bewaard} one {De naam van het deel en het geplande hoofdstuk worden niet bewaard} other {De naam van het deel en de {plannedChapters} geplande hoofdstukken worden niet bewaard}}: wilt u dat terug, kies dan',
                `“${isolated('{undo}')}”`,
                'in het bericht dat volgt. De onderdelen erna worden opnieuw genummerd.',
            ].join(' '),
            planned: `Dit is alleen gepland, dus er gaat geen tekst verloren, maar de titel wordt niet bewaard: wilt u die terug, kies dan “${isolated('{undo}')}” in het bericht dat volgt. De onderdelen erna worden opnieuw genummerd.`,
            written:
                'De tekst blijft bewaard: u vindt die in de editor onder “Niet in het boek” en kunt die daar terugzetten. De onderdelen erna worden opnieuw genummerd.',
        },
        rename: 'Naam wijzigen…',
        start: 'Beginnen met schrijven…',
        startWriting: 'Beginnen met schrijven',
        where: {
            after: `Na “${isolated('{name}')}”.`,
            before: `Voor “${isolated('{name}')}”.`,
            endOfPart: `Aan het einde van “${isolated('{name}')}”.`,
        },
    },
    pdf: {
        name: 'PDF',
        open: 'Openen in de boekweergave',
        page: 'Pagina {page} van {total}',
        pageAlone: 'Pagina {page}',
        preview: 'PDF-voorbeeld',
        resize: 'Breedte van de tekst en de PDF',
        updating: 'Bezig met bijwerken',
    },
    picker: {
        description:
            'Alle hoofdstukken en notities in de volgorde van het boek. Met geplande onderdelen kunt u hier beginnen.',
        emptyHint: 'Controleer de spelling of zoek op één woord uit de titel.',
        maintainer: 'Voor de beheerder',
        manifest: 'Volgorde van het boek',
        manifestHint:
            'Deze lijst bepaalt welke hoofdstukken in het boek staan en in welke volgorde. Om te schrijven hebt u hem niet nodig: het menu naast elk hoofdstuk doet hetzelfde.',
        planned: 'gepland',
        putBack: `“${isolated('{title}')}” terugzetten in het boek…`,
        removed: 'Verwijderd, met de eerdere versies',
        search: 'Een hoofdstuk zoeken…',
        startWriting: 'Beginnen met schrijven',
        strays: 'Niet in het boek',
        title: 'Aan welke tekst wilt u werken?',
    },
    place: {
        after: `Na “${isolated('{name}')}”`,
        chooseAgain: 'Kies opnieuw',
        first: 'Aan het begin',
        gone: 'De plaats die u had gekozen, bestaat niet meer. Kies opnieuw waar dit komt.',
        now: {
            after: `Dit staat nu na “${isolated('{name}')}”.`,
            bookStart: 'Dit staat nu aan het begin van het boek.',
            inPart: `Dit staat nu in het deel “${isolated('{part}')}”, na “${isolated('{name}')}”.`,
            outside: `Dit staat nu buiten de delen, na “${isolated('{name}')}”.`,
            partStart: `Dit staat nu aan het begin van het deel “${isolated('{part}')}”.`,
        },
        outside: 'Buiten de delen',
        part: 'Deel',
        position: 'Plaats',
        same: 'Het staat hier al. Kies een andere plaats.',
    },
    search: {
        close: 'Zoeken sluiten',
        count: '{current} van {total}',
        exact: 'Alleen hele woorden die precies zo geschreven zijn, worden vervangen.',
        label: 'Zoeken in deze tekst',
        many: 'meer dan {total}',
        next: 'Volgend resultaat',
        none: 'Niets gevonden',
        placeholder: 'Zoeken in deze tekst…',
        previous: 'Vorig resultaat',
        replace: 'Vervangen',
        replaceAll: 'Alles vervangen',
        replaced:
            '{count, plural, one {{total} keer vervangen.} other {{total} keer vervangen.}}',
        replacement: 'Vervangen door',
        showReplace: 'Zoeken en vervangen',
        undo: 'Ongedaan maken',
    },
    status: {
        failed: 'Niet opgeslagen',
        kept: 'Wat u typte, is ook in deze browser bewaard.',
        problems:
            '{count, plural, =0 {Geen waarschuwingen} one {{problems} waarschuwing} other {{problems} waarschuwingen}}',
        saved: 'Opgeslagen',
        saving: 'Bezig met opslaan…',
        unchanged: 'Geen wijzigingen',
        unsaved: 'Nog niet opgeslagen',
        words: '{count, plural, one {{words} woord} other {{words} woorden}}',
    },
    title: 'Editor',
    toolbar: {
        bold: 'Vet',
        bulletList: 'Lijst met opsommingstekens',
        halfSpace: 'Halve spatie',
        halfSpaceHint: `Houdt twee delen van één woord bij elkaar, zoals in ${isolated('می‌شود')}`,
        heading: 'Kop van een paragraaf',
        headings: 'Koppen',
        history: 'Geschiedenis',
        italic: 'Cursief',
        label: 'Editor',
        more: 'Meer hulpmiddelen',
        numberedList: 'Genummerde lijst',
        pdf: 'Boekpagina naast de tekst',
        quote: 'Citaat',
        redo: 'Opnieuw uitvoeren',
        save: 'Opslaan',
        search: 'Zoeken in deze tekst',
        subheading: 'Kop van een subparagraaf',
        table: 'Tabel',
        undo: 'Ongedaan maken',
    },
    view: {
        label: 'Tekst of boekpagina',
        page: 'Boekpagina',
        text: 'Tekst',
    },
};
