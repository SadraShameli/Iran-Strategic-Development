import type { accessMessages } from '~/lib/i18n/messages/en/access';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchAccessMessages: Translated<typeof accessMessages> = {
    email: 'E-mailadres',
    emailMissing: 'Vul uw e-mailadres in.',
    failed: 'Inloggen is niet gelukt. Probeer het zo meteen opnieuw.',
    help: 'Nog geen account of uw wachtwoord vergeten? <contact>Neem contact op</contact>',
    hidePassword: 'Wachtwoord verbergen',
    intro: 'Het boek, het onderzoek en de werkomgeving zijn alleen toegankelijk voor projectleden.',
    menu: {
        checking: 'Er wordt gekeken of u bent ingelogd',
        contact: 'Contact',
        instagram: 'Instagrampagina, opent in een nieuw tabblad',
        label: 'Account en instellingen',
        site: 'Openbare website',
        socials: 'Sociale media',
        theme: 'Thema',
        workspace: 'Werkomgeving',
    },
    newTab: 'opent in een nieuw tabblad',
    otherMember: {
        description:
            'Een ander lid is in deze browser ingelogd, dus deze pagina wordt niet getoond en er kan nu niets van worden opgeslagen. Het lid dat de pagina opende, kan in een ander tabblad opnieuw inloggen en daarna hier verdergaan. Laad de pagina opnieuw om die voor uzelf te openen.',
        title: 'Deze pagina is voor een ander lid geopend',
        typed: {
            description:
                'Op deze pagina is iets getypt dat niet is opgeslagen, ook niet als concept. Als u de pagina opnieuw laadt, gaat het verloren.',
            keep: 'Terug',
            submit: 'Weggooien',
            title: 'Weggooien wat er is getypt?',
        },
    },
    password: 'Wachtwoord',
    passwordMissing: 'Vul uw wachtwoord in.',
    showPassword: 'Wachtwoord tonen',
    signOut: 'Uitloggen',
    signOutFailed:
        'Uitloggen is niet gelukt, dus u bent nog ingelogd. Probeer het zo meteen opnieuw.',
    submit: 'Werkomgeving openen',
    submitting: 'Bezig met inloggen…',
    title: 'Inloggen',
    tooMany: 'Te veel pogingen. Wacht 15 minuten en probeer het opnieuw.',
    unchecked:
        'De veiligheidscontrole is niet gelukt. Wacht tot die klaar is of laad de pagina opnieuw, en probeer het dan nog eens.',
    wrong: 'Het e-mailadres of wachtwoord klopt niet.',
};
