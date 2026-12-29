import type { contactMessages } from '~/lib/i18n/messages/en/contact';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchContactMessages: Translated<typeof contactMessages> = {
    description:
        'Neem contact op met Iran Strategic Development voor een vraag, kritiek of een voorstel over het plan om het Iraanse onderwijsstelsel te hervormen.',
    direct: {
        copied: 'Gekopieerd',
        copy: 'E-mailadres kopiëren',
        copyFailed:
            'Het adres kon niet worden gekopieerd. Selecteer het en kopieer het zelf.',
        email: 'E-mail',
        heading: 'Rechtstreeks contact',
        instagram: 'Instagram',
        newTab: '{handle}, opent in een nieuw tabblad',
    },
    form: {
        email: 'E-mailadres',
        emailProblem: 'Vul een geldig e-mailadres in, zoals naam@example.com.',
        failed: 'Uw bericht is niet verzonden. Probeer het opnieuw of schrijf naar <address></address>.',
        message: 'Bericht',
        messageProblem: 'Schrijf uw bericht.',
        messageTooLong:
            'Uw bericht is {count, plural, one {{excess} teken} other {{excess} tekens}} te lang. Er is ruimte voor {limit}.',
        name: 'Naam',
        nameProblem: 'Vul uw naam in.',
        nameTooLong:
            'De naam is {count, plural, one {{excess} teken} other {{excess} tekens}} te lang. Er is ruimte voor {limit}.',
        privacy: 'Lees wat we <privacy>over u bewaren</privacy>.',
        send: 'Bericht verzenden',
        sending: 'Bezig met verzenden…',
        tooMany:
            'Er zijn te veel berichten verzonden. Probeer het over een uur opnieuw of schrijf naar <address></address>.',
        unchecked:
            'De veiligheidscontrole is niet gelukt. Wacht tot die klaar is of laad de pagina opnieuw, en probeer het dan nog eens. U kunt ook schrijven naar <address></address>.',
        unavailable:
            'Het formulier kan nu geen berichten verzenden. Schrijf naar <address></address>.',
        website: 'Laat dit veld leeg',
    },
    heading: 'Neem <mark>contact</mark> op',
    lead: 'Stuur ons uw vraag, kritiek of voorstel over het plan om het Iraanse onderwijsstelsel te hervormen.',
    sent: {
        again: 'Nog een bericht schrijven',
        heading: 'Uw bericht is ontvangen',
        text: 'Dank voor uw bericht. We sturen ons antwoord naar dit adres:',
    },
    title: 'Contact',
};
