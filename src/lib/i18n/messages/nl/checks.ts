import type { checksMessages } from '~/lib/i18n/messages/en/checks';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchChecksMessages: Translated<typeof checksMessages> = {
    book: {
        clean: 'Geen bevindingen.',
        description:
            'Aandachtspunten in de hoofdstukken, volgens de laatste bijwerking.',
        title: 'Controle van het manuscript',
    },
    draft: {
        fixLetters: 'Perzische ی en ک gebruiken',
        goToLine: 'Naar de regel gaan',
        line: 'Regel {line}',
        title: 'Bevindingen van de controle',
    },
    findings: {
        anchorMissing:
            'verwijst naar {target}, maar die kop staat niet in dit hoofdstuk',
        arabicLetters:
            'gebruikt de Arabische ي of ك; schrijf de Perzische ی en ک',
        emoji: 'bevat een emoji; het boek gebruikt in plaats daarvan woorden',
        fileMissing: 'noemt {entry}, maar {file} bestaat niet',
        imageLeftOut:
            'bevat een afbeelding; het boek toont alleen de beschrijving, niet de afbeelding',
        leftoverNotes:
            'bevat nog {notes, plural, one {# achtergebleven aantekening} other {# achtergebleven aantekeningen}}; verwijder deze',
        leftoverPasted:
            'bevat nog {pasted, plural, one {# geplakte passage} other {# geplakte passages}}; verwijder deze',
        leftoverPastedAndNotes:
            'bevat nog {pasted, plural, one {# geplakte passage} other {# geplakte passages}} en {notes, plural, one {# achtergebleven aantekening} other {# achtergebleven aantekeningen}}; verwijder deze',
        linkEmpty: 'bevat een link zonder adres',
        manifest: '{message}',
        manualChapterLabel:
            'begint met een hoofdstukaanduiding; aanduidingen zoals «فصل ششم» worden automatisch toegevoegd, dus schrijf alleen de titel',
        orphanChapterFile:
            'staat niet in book.yml en hoort dus niet bij het boek',
        rawHtml: 'bevat HTML; gebruik Markdown',
        referenceNow: 'noemt «{reference}», dat nu «{now}» is',
        referenceToNoChapter:
            'noemt «{reference}», maar het boek heeft geen hoofdstuk {number, number, ::group-off}',
        referenceToNoPart:
            'noemt «{reference}», maar het boek heeft geen deel {number, number, ::group-off}',
        titleMissing:
            'moet beginnen met één kop met # waarin de titel van het hoofdstuk staat',
        titleRepeated: 'heeft een tweede kop met #; gebruik ## voor paragrafen',
    },
    manifestIssues: {
        chapterFile:
            'het hoofdstukbestand hier moet een .md-bestand van het boek zijn',
        chapterForm:
            'een hoofdstuk in een deel is een hoofdstukbestand, of planned: met de titel',
        contentsEmpty:
            'het boek heeft minstens één onderdeel onder contents: nodig',
        entryForm:
            'een onderdeel is een hoofdstukbestand, of begint met planned:, met part: en chapters:, of met note: en planned: of file:',
        fieldEmpty: '{field}: is leeg',
        fieldMissing: '{field}: ontbreekt',
        fieldUnknown: '{field}: hoort hier niet',
        fieldWrong: '{field}: heeft een waarde die hier niet past',
        fileRepeated: '{file} staat meer dan één keer in de lijst',
        missing: 'de inhoudsopgave van het boek, book.yml, ontbreekt',
        noteChoice: 'een notitie heeft planned: of file: nodig, niet allebei',
        noteFile:
            'het bestand van een notitie moet een .md-bestand van het boek zijn',
        other: 'de inhoudsopgave bevat hier een fout ({message})',
        plannedTitle:
            'na planned: moet de titel van het geplande hoofdstuk of true staan',
        syntax: 'de inhoudsopgave is vanaf hier niet leesbaar; controleer de spaties, streepjes, dubbele punten en aanhalingstekens ({message})',
        withoutFields:
            'de inhoudsopgave is leeg of heeft geen title: en contents:',
    },
    names: {
        arabicLetters: 'Arabische letters',
        chapterReference: 'Verwijzing naar een hoofdstuk',
        emoji: 'Emoji',
        leftoverText: 'Achtergebleven tekst',
        lostLink: 'Link of afbeelding',
        manifest: 'Inhoudsopgave',
        manifestFilesExist: 'Ontbrekend bestand',
        manualChapterLabel: 'Getypte hoofdstukaanduiding',
        orphanChapterFile: 'Bestand buiten het boek',
        rawHtml: 'HTML-code',
        singleChapterHeading: 'Titel van het hoofdstuk',
    },
    refusals: {
        alreadyWritten:
            '{kind, select, note {Notitie} part {Deel} other {Hoofdstuk}} {number, number, ::group-off} is al geschreven in {file}.',
        cannotRename:
            '{kind, select, note {Notitie} part {Deel} other {Hoofdstuk}} {number, number, ::group-off} kan hier geen andere naam krijgen.',
        entryGone:
            'Het boek heeft geen {kind, select, note {notitie} part {deel} other {hoofdstuk}} {number, number, ::group-off} meer. Laad de pagina opnieuw.',
        fileAppeared:
            '{file} is intussen aangemaakt. Laad de pagina opnieuw en probeer het nog eens.',
        fileChanged:
            '{file} is intussen gewijzigd. Laad de pagina opnieuw en probeer het nog eens.',
        fileMissing: '{file} ontbreekt.',
        manifestChanged:
            'De inhoudsopgave is gewijzigd nadat deze pagina is geopend. Laad de pagina opnieuw en probeer het nog eens.',
        manifestInvalid:
            'De inhoudsopgave, book.yml, bevat een fout{line, plural, =0 {} other { op regel {line, number, ::group-off}}}. Herstel die eerst.',
        manifestMissing: 'De inhoudsopgave van het boek, book.yml, ontbreekt.',
        manifestWouldBreak:
            'Deze wijziging zou de inhoudsopgave beschadigen en is daarom niet doorgevoerd ({message}).',
        nextToItself: 'Een onderdeel kan niet naast zichzelf worden geplaatst.',
        noChapterList:
            'Deel {number, number, ::group-off} heeft geen lijst chapters: in book.yml.',
        noContents: 'De inhoudsopgave, book.yml, heeft geen contents:.',
        notWritten: 'Alleen hoofdstukken en notities hebben een eigen tekst.',
        titleNeeded:
            '{kind, select, note {Notitie} part {Deel} other {Hoofdstuk}} {number, number, ::group-off} heeft nog geen titel. Voeg eerst een titel toe.',
        topLevelOnly:
            'Een {kind, select, note {notitie} other {deel}} kan niet binnen een deel staan. Plaats het onderdeel voor of na een deel, een los hoofdstuk of een notitie.',
        unknown: '{message}',
        writtenInFile:
            'De titel van {kind, select, note {notitie} part {deel} other {hoofdstuk}} {number, number, ::group-off} is de kop met # in {file}. Wijzig de titel daar.',
    },
    severity: {
        error: 'fout',
        info: 'info',
        warning: 'waarschuwing',
    },
    table: {
        allFiles: 'Alle bestanden',
        allNames: 'Alle controles',
        allSeverities: 'Elke ernst',
        file: 'Plaats',
        finding: 'Bevinding',
        name: 'Controle',
        search: 'Zoeken in bevindingen…',
        severity: 'Ernst',
    },
    unknown: 'De controle “{code}” meldt: {message}',
};
