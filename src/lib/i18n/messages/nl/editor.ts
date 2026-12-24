import type { editorMessages } from '~/lib/i18n/messages/en/editor';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchEditorMessages: Translated<typeof editorMessages> = {
    addEntry: {
        action: 'Toevoegen',
        atEndOfBook: 'Aan het einde van het boek.',
    },
    codeMirror: {
        all: 'alles',
        byWord: 'heel woord',
        chapterText: 'Tekst van het hoofdstuk',
        close: 'sluiten',
        currentMatch: 'huidig resultaat',
        diagnostics: 'Bevindingen',
        find: 'Zoeken',
        go: 'ga',
        goToLine: 'Naar regel gaan',
        matchCase: 'hoofdlettergevoelig',
        next: 'volgende',
        noDiagnostics: 'Geen bevindingen',
        onLine: 'op regel',
        previous: 'vorige',
        regexp: 'reguliere expressie',
        replace: 'vervangen',
        replaceAll: 'alles vervangen',
        replacedMatches: '$ resultaten vervangen',
        replacedOnLine: 'resultaat vervangen op regel $',
        replaceField: 'Vervangen',
        selectionDeleted: 'Selectie verwijderd',
    },
    conflict: {
        changed: {
            description:
                'De opgeslagen tekst is gewijzigd terwijl u schreef: iemand anders heeft hem opgeslagen, of u deed dat zelf in een ander tabblad. Uw wijzigingen zijn nog niet opgeslagen. Als u uw versie behoudt, vervangt die de opgeslagen versie. Als u de opgeslagen versie gebruikt, gaan uw niet-opgeslagen wijzigingen verloren. U kunt de twee eerst vergelijken.',
            keepMine: 'Mijn versie behouden',
            takeTheirs: 'De opgeslagen versie gebruiken',
            title: 'Deze tekst is gewijzigd',
        },
        compare: 'Vergelijken',
        deleted: {
            description:
                'Deze tekst is verwijderd terwijl u aan het bewerken was. Als u uw tekst opslaat, wordt het bestand opnieuw aangemaakt. Als u het sluit, blijft het verwijderd en wordt uw tekst niet opgeslagen.',
            keepMine: 'Mijn tekst opnieuw opslaan',
            takeTheirs: 'Bestand sluiten',
            title: 'Deze tekst is verwijderd',
        },
        hideDifferences: 'Verschillen verbergen',
        mine: 'Uw versie',
        notSaved: 'Uw versie is niet opgeslagen, maar staat hier nog.',
        saved: 'Opgeslagen versie',
    },
    diff: {
        hidden: '{count, plural, one {{lines} ongewijzigde regel} other {{lines} ongewijzigde regels}}',
        inline: 'In één kolom',
        layout: 'Weergave',
        same: 'Geen verschillen.',
        sideBySide: 'Naast elkaar',
    },
    draft: {
        chooseFirst:
            'Kies eerst Terugzetten of Weggooien voor de bewaarde wijzigingen voordat u opslaat.',
        description:
            'Bewaard: {when}. U kunt de tekst pas bewerken als u kiest: zet de wijzigingen terug om verder te schrijven, of gooi ze definitief weg en gebruik de opgeslagen tekst.',
        discard: 'Weggooien',
        missing:
            'Bewaard: {when}. Zet ze terug om verder te schrijven: als u opslaat, wordt het bestand opnieuw aangemaakt. Als u ze weggooit, zijn ze definitief weg.',
        others: '{count, plural, one {Er is ook nog één ouder concept van dit bestand bewaard.} other {Er zijn ook nog {drafts} oudere concepten van dit bestand bewaard.}} U ziet het volgende concept als u dit concept weggooit of het bestand opnieuw opent.',
        restore: 'Terugzetten',
        stale: 'De tekst is opnieuw opgeslagen nadat deze wijzigingen zijn bewaard. Als u ze terugzet, wordt u bij het opslaan eerst gevraagd de twee versies te vergelijken.',
        title: 'Niet-opgeslagen wijzigingen zijn in deze browser bewaard',
    },
    edits: {
        added: '«{title}» is aan het boek toegevoegd.',
        moved: '«{name}» is verplaatst.',
        rebuildFirst:
            'Het boek wordt bijgewerkt. Over een ogenblik kan dit weer.',
        reload: 'Opnieuw laden',
        removed: '«{name}» is uit het boek verwijderd.',
        renamed: 'De naam is gewijzigd.',
        started: 'U kunt in het nieuwe bestand gaan schrijven.',
    },
    entry: {
        cancel: 'Annuleren',
        gone: 'Dit onderdeel staat niet meer in het boek: het is verwijderd of heeft een andere naam gekregen terwijl dit venster openstond. Sluit het venster en probeer het opnieuw.',
        insert: {
            createFile: 'Het bestand nu aanmaken',
            createFileHint: 'Anders komt het als gepland in de lijst.',
            submit: 'Toevoegen',
            title: 'Aan het boek toevoegen',
        },
        kind: 'Soort',
        kinds: {
            chapter: 'Hoofdstuk',
            note: 'Notitie',
            part: 'Deel',
        },
        label: 'Aanduiding',
        labelExample: 'Bijvoorbeeld «یادداشت»',
        remove: {
            submit: 'Verwijderen',
            title: '<entry>«{name}»</entry> uit het boek verwijderen?',
        },
        rename: {
            submit: 'Naam wijzigen',
            title: 'Naam wijzigen',
            writesHeading:
                'De nieuwe titel vervangt ook de kop boven de tekst. De rest van de tekst verandert niet.',
            writesManifest:
                'De nieuwe naam verschijnt in de inhoudsopgave van het boek.',
        },
        title: 'Titel',
    },
    failure: {
        forbidden: 'Het boek kan alleen via deze website worden gewijzigd.',
        noDetail: 'De opdracht is mislukt ({reason}).',
        reported: '{reason}',
        signedOut:
            'U bent niet meer ingelogd. Log opnieuw in en probeer het hier nog eens.',
        unreachable:
            'De website is niet bereikbaar. Controleer uw internetverbinding en probeer het opnieuw.',
    },
    file: {
        chooseAnother: 'Een ander bestand kiezen',
        failed: 'Het bestand kon niet worden geopend',
        hasDraft:
            'Uw niet-opgeslagen wijzigingen in dit bestand zijn in deze browser bewaard. U kunt ze terugzetten zodra het bestand opent.',
        missing: 'Dit bestand bestaat niet',
        notKept:
            'Deze browser kan geen concept van uw wijzigingen bewaren, omdat de opslagruimte vol of geblokkeerd is. Sla op voordat u deze pagina sluit.',
        notSaved:
            'Het bestand is niet opgeslagen, maar uw tekst staat nog op deze pagina. {reason}',
        retry: 'Opnieuw proberen',
        signedOut:
            'U bent niet meer ingelogd, dus er kan nu niets worden opgeslagen. Uw tekst staat nog op deze pagina. Log opnieuw in en sla hier op.',
    },
    history: {
        all: 'Alle versies',
        authors: {
            import: 'Geïmporteerd',
            local: 'Naamloos',
        },
        byline: '{date} · {author}',
        cancel: 'Annuleren',
        changed:
            'Er is niets teruggezet, want de tekst is intussen gewijzigd. Laad de pagina opnieuw en probeer het nog eens.',
        confirm: {
            description:
                'De tekst wordt weer zoals op {date}. De huidige tekst blijft in de geschiedenis staan, zodat u ernaar terug kunt.',
            submit: 'Terugzetten',
            title: 'Deze versie terugzetten?',
        },
        empty: {
            description: 'Elke keer dat u opslaat, verschijnt hier een versie.',
            title: 'Nog geen opgeslagen versies',
        },
        kinds: {
            created: 'Aangemaakt',
            imported: 'Eerste versie',
            removed: 'Verwijderd',
            restored: 'Eerdere versie teruggezet',
            saved: 'Opgeslagen',
        },
        list: 'Versies',
        restore: 'Deze versie terugzetten',
        restored: 'De versie van {date} is teruggezet.',
        savedNow: 'Huidige opgeslagen tekst',
        saveFirst:
            'Sla uw wijzigingen op of gooi ze weg voordat u een oudere versie terugzet.',
        title: 'Geschiedenis',
    },
    leave: {
        description:
            'Uw wijzigingen blijven als concept in deze browser staan en u kunt ze terugzetten als u dit bestand weer opent.',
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
        moveDown: 'Omlaag',
        moveUp: 'Omhoog',
        remove: 'Uit het boek verwijderen…',
        removes: {
            part: '{count, plural, =0 {Dit deel heeft geen hoofdstukken.} one {Het hoofdstuk in dit deel verdwijnt ook uit het boek.} other {De {chapters} hoofdstukken in dit deel verdwijnen ook uit het boek.}} Er wordt geen tekst gewist.',
            planned:
                'Dit is alleen gepland, dus er gaat geen tekst verloren. De onderdelen erna worden opnieuw genummerd.',
            written:
                'De tekst blijft bewaard als {file}. De onderdelen erna worden opnieuw genummerd.',
        },
        rename: 'Naam wijzigen…',
        startWriting: 'Beginnen met schrijven',
        where: {
            after: 'Na «{name}».',
            before: 'Voor «{name}».',
            endOfPart: 'Aan het einde van «{name}».',
        },
    },
    pdf: {
        empty: {
            description:
                'De PDF verschijnt hier zodra het boek voor het eerst is bijgewerkt.',
            title: 'Nog geen PDF',
        },
        failed: 'De PDF kon niet worden getoond',
        name: 'PDF',
        open: 'Openen in de boekweergave',
        page: 'Pagina {page} van {total}',
        preview: 'PDF-voorbeeld',
        resize: 'Breedte van de tekst en de PDF',
        retry: 'Opnieuw proberen',
        updating: 'Bezig met bijwerken',
    },
    picker: {
        description:
            'Alle hoofdstukken en notities in de volgorde van het boek. Met geplande onderdelen kunt u hier beginnen.',
        empty: 'Niets gevonden.',
        manifest: 'Inhoudsopgave van het boek',
        planned: 'gepland',
        removed: 'Verwijderd, met de eerdere versies',
        search: 'Een hoofdstuk of bestand zoeken…',
        settings: 'Instellingen van het boek',
        startWriting: 'Beginnen met schrijven',
        strays: 'Niet in het boek',
        title: 'Een bestand kiezen om te bewerken',
    },
    search: {
        close: 'Zoeken sluiten',
        label: 'Zoeken in dit bestand',
        next: 'Volgend resultaat',
        placeholder: 'Zoeken in dit bestand…',
        previous: 'Vorig resultaat',
    },
    status: {
        failed: 'Niet opgeslagen',
        position: 'Regel {line}, kolom {column}',
        saved: 'Opgeslagen',
        saving: 'Bezig met opslaan…',
        unchanged: 'Geen wijzigingen',
        unkept: 'Niet-opgeslagen wijzigingen, niet als concept bewaard',
        unsaved:
            'Niet-opgeslagen wijzigingen, als concept bewaard in deze browser',
        words: '{count, plural, one {{words} woord} other {{words} woorden}}',
    },
    title: 'Editor',
    toolbar: {
        bold: 'Vet',
        bulletList: 'Lijst met opsommingstekens',
        halfSpace: 'Halve spatie (ZWNJ)',
        heading: 'Kop van een paragraaf',
        history: 'Geschiedenis',
        italic: 'Cursief',
        label: 'Editor',
        more: 'Meer hulpmiddelen',
        numberedList: 'Genummerde lijst',
        pdf: 'PDF naast de tekst',
        quote: 'Citaat',
        redo: 'Opnieuw uitvoeren',
        save: 'Opslaan',
        search: 'Zoeken in dit bestand',
        subheading: 'Kop van een subparagraaf',
        table: 'Tabel',
        undo: 'Ongedaan maken',
    },
};
