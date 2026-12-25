import type { checksMessages } from '~/lib/i18n/messages/en/checks';
import type { Translated } from '~/lib/i18n/messages/Translated';

import { isolated } from '~/lib/i18n/bidi';

export const dutchChecksMessages: Translated<typeof checksMessages> = {
    book: {
        clean: 'Geen bevindingen.',
        description:
            'Aandachtspunten in de hoofdstukken, volgens de laatste update.',
        title: 'Controle van het manuscript',
    },
    draft: {
        fixLetters: `Perzische ${isolated('ی')} en ${isolated('ک')} gebruiken`,
        goToLine: 'Naar regel gaan',
        line: 'Regel {line}',
        title: 'Bevindingen van de controle',
    },
    findings: {
        anchorMissing: `De link gaat naar ${isolated('{target}')}, maar die kop staat niet in deze tekst. Verbeter de link of verwijder die.`,
        arabicLetters: `In deze regel staat een Arabische ${isolated('ي')} of ${isolated('ك')}. Schrijf in plaats daarvan de Perzische ${isolated('ی')} en ${isolated('ک')}.`,
        emoji: 'In deze regel staat een emoji. Het boek heeft geen emoji’s; schrijf in plaats daarvan een woord.',
        fileMissing: `In de volgorde van het boek staat ${isolated('{entry}')}, maar die tekst bestaat niet. Verbeter de naam of haal die weg.`,
        imageLeftOut:
            'In deze regel staat een afbeelding. Het boek toont alleen de beschrijving, niet de afbeelding. Vul de beschrijving aan of verwijder de afbeelding.',
        leftoverNotes:
            'In de tekst {notes, plural, one {staat nog # achtergebleven aantekening. Verwijder die.} other {staan nog # achtergebleven aantekeningen. Verwijder ze.}}',
        leftoverPasted:
            'In de tekst {pasted, plural, one {staat nog # geplakte passage. Verwijder die.} other {staan nog # geplakte passages. Verwijder ze.}}',
        leftoverPastedAndNotes:
            'In de tekst staan nog {pasted, plural, one {# geplakte passage} other {# geplakte passages}} en {notes, plural, one {# achtergebleven aantekening} other {# achtergebleven aantekeningen}}. Verwijder ze.',
        linkEmpty:
            'In deze regel staat een link zonder adres. Vul het adres in of verwijder de link.',
        manifest:
            'De volgorde van het boek bevat een fout. Verbeter die of zet een eerdere versie terug vanuit de geschiedenis.',
        manualChapterLabel: `De titel begint met een hoofdstuknummer. Een aanduiding zoals “${isolated('فصل ششم')}” wordt automatisch toegevoegd, dus schrijf alleen de titel.`,
        orphanChapterFile:
            'Deze tekst staat niet in de volgorde van het boek, dus lezers zien die niet. Voeg de tekst toe aan de volgorde als die bij het boek hoort.',
        rawHtml:
            'In deze regel staat code van een webpagina. Verwijder de code en gebruik in plaats daarvan de knoppen van de editor.',
        referenceNow: `De tekst noemt “${isolated('{reference}')}”. Dat is nu “${isolated('{now}')}”. Bedoelt u een ander hoofdstuk of deel, verbeter dan het nummer. Anders hoeft er niets te veranderen.`,
        referenceToNoChapter: `De tekst noemt “${isolated('{reference}')}”, maar het boek heeft geen hoofdstuk {number, number, ::group-off}. Verbeter het nummer.`,
        referenceToNoPart: `De tekst noemt “${isolated('{reference}')}”, maar het boek heeft geen deel {number, number, ::group-off}. Verbeter het nummer.`,
        titleMissing:
            'De eerste regel moet de titel van het hoofdstuk zijn. Typ daar # en een spatie, en dan de titel.',
        titleRepeated:
            'De tekst heeft een tweede hoofdstuktitel. Maak van deze regel een kop van een paragraaf met de knop daarvoor in de editor.',
    },
    manifestIssues: {
        chapterFile:
            'De naam van de hoofdstuktekst moet eindigen op .md. Verbeter de naam.',
        chapterForm:
            'Een hoofdstuk in een deel is de naam van de tekst, of planned: met de titel. Verbeter deze regel.',
        contentsEmpty:
            'Het boek is leeg. Schrijf minstens één onderdeel onder contents:.',
        entryForm:
            'Dit onderdeel is niet duidelijk. Schrijf de naam van een tekst, of begin met planned:, met part: en chapters:, of met note: en planned: of file:.',
        fieldEmpty: 'Achter {field}: staat niets. Vul de waarde in.',
        fieldMissing: 'De regel {field}: ontbreekt. Voeg die toe.',
        fieldUnknown: '{field}: hoort hier niet. Verwijder die regel.',
        fieldWrong: 'De waarde achter {field}: past hier niet. Verbeter die.',
        fileRepeated: `${isolated('{file}')} staat meer dan één keer in de volgorde van het boek. Verwijder de extra regels.`,
        missing:
            'De volgorde van het boek ontbreekt. Zet een eerdere versie terug vanuit de geschiedenis.',
        noteChoice:
            'Een notitie heeft planned: of file: nodig, niet allebei. Houd er één.',
        noteFile:
            'De naam van de tekst van een notitie moet eindigen op .md. Verbeter de naam.',
        other: 'In de volgorde van het boek staat hier een fout. Vergelijk deze regel met de regels eromheen.',
        plannedTitle: 'Schrijf na planned: de geplande titel of true.',
        syntax: 'De volgorde van het boek is vanaf hier niet leesbaar. Controleer de spaties, streepjes, dubbele punten en aanhalingstekens.',
        withoutFields:
            'De volgorde van het boek is leeg of heeft geen title: en contents:. Voeg die toe.',
    },
    names: {
        arabicLetters: 'Arabische letters',
        chapterReference: 'Verwijzing naar een hoofdstuk',
        emoji: 'Emoji',
        leftoverText: 'Achtergebleven tekst',
        lostLink: 'Link of afbeelding',
        manifest: 'Volgorde van het boek',
        manifestFilesExist: 'Ontbrekende tekst',
        manualChapterLabel: 'Getypte hoofdstukaanduiding',
        orphanChapterFile: 'Tekst buiten het boek',
        rawHtml: 'Code van een webpagina',
        singleChapterHeading: 'Titel van het hoofdstuk',
    },
    place: {
        chapter: 'Hoofdstuk {number}',
        chapterTitle: `${isolated('{place}')}: ${isolated('{title}')}`,
        line: '{place}, regel {line}',
        note: `Notitie “${isolated('{title}')}”`,
        text: `Tekst “${isolated('{name}')}”`,
    },
    refusals: {
        alreadyListed: 'Deze tekst staat al in het boek.',
        alreadyWritten:
            '{kind, select, note {Notitie} part {Deel} other {Hoofdstuk}} {number, number, ::group-off} heeft al een tekst.',
        cannotRename:
            '{kind, select, note {Notitie} part {Deel} other {Hoofdstuk}} {number, number, ::group-off} kan hier geen andere naam krijgen.',
        entryGone:
            'Het boek heeft geen {kind, select, note {notitie} part {deel} other {hoofdstuk}} {number, number, ::group-off} meer. Laad de pagina opnieuw.',
        fileAppeared:
            'Deze tekst is intussen aangemaakt. Laad de pagina opnieuw en probeer het nog eens.',
        fileChanged:
            'Deze tekst is intussen gewijzigd. Laad de pagina opnieuw en probeer het nog eens.',
        fileMissing: 'Deze tekst bestaat niet meer. Laad de pagina opnieuw.',
        manifestChanged:
            'De volgorde van het boek is gewijzigd nadat deze pagina is geopend. Laad de pagina opnieuw en probeer het nog eens.',
        manifestInvalid:
            'De volgorde van het boek bevat een fout{line, plural, =0 {} other { op regel {line, number, ::group-off}}}. Herstel die eerst.',
        manifestMissing: 'De volgorde van het boek ontbreekt.',
        manifestWouldBreak:
            'Deze wijziging zou de volgorde van het boek beschadigen en is daarom niet doorgevoerd.',
        nextToItself: 'Een onderdeel kan niet naast zichzelf worden geplaatst.',
        noChapterList:
            'Deel {number, number, ::group-off} heeft geen lijst met hoofdstukken in de volgorde van het boek.',
        noContents:
            'De volgorde van het boek heeft geen lijst met hoofdstukken.',
        notWritten: 'Alleen hoofdstukken en notities hebben een eigen tekst.',
        titleNeeded:
            '{kind, select, note {Notitie} part {Deel} other {Hoofdstuk}} {number, number, ::group-off} heeft nog geen titel. Voeg eerst een titel toe.',
        topLevelOnly:
            'Een {kind, select, note {notitie} other {deel}} kan niet binnen een deel staan. Plaats het onderdeel voor of na een deel, een los hoofdstuk of een notitie.',
        undoTooLate:
            'Het boek is hierna opnieuw gewijzigd. Daarom kan dit hier niet meer ongedaan worden gemaakt.',
        unknown:
            'De wijziging is niet doorgevoerd. De website meldt: {message}',
        writtenInFile:
            'De titel van {kind, select, note {notitie} part {deel} other {hoofdstuk}} {number, number, ::group-off} is de eerste regel van de tekst. Wijzig de titel daar.',
    },
    severity: {
        error: 'Fout',
        info: 'Info',
        warning: 'Waarschuwing',
    },
    table: {
        allFiles: 'Alle plaatsen',
        allNames: 'Alle controles',
        allSeverities: 'Alle niveaus',
        file: 'Plaats',
        finding: 'Bevinding',
        name: 'Controle',
        search: 'Zoeken in bevindingen…',
        severity: 'Ernst',
    },
    unknown: `De controle “${isolated('{code}')}” meldt: ${isolated('{message}')}`,
};
