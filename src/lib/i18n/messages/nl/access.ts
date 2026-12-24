import type { accessMessages } from '~/lib/i18n/messages/en/access';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchAccessMessages: Translated<typeof accessMessages> = {
    again: 'Opnieuw inloggen in een nieuw tabblad',
    back: 'Terug naar de voorpagina',
    email: 'E-mailadres',
    failed: 'Inloggen is niet gelukt. Probeer het zo meteen opnieuw.',
    intro: 'Het boek, het onderzoek en de werkomgeving zijn alleen toegankelijk voor projectleden.',
    menu: {
        contact: 'Contact',
        email: 'Een e-mail sturen',
        instagram: 'Instagrampagina, opent in een nieuw tabblad',
        label: 'Account en instellingen',
        site: 'Openbare website',
        socials: 'Sociale media',
        theme: 'Thema',
        workspace: 'Werkomgeving',
    },
    missing: 'Vul uw e-mailadres en wachtwoord in.',
    password: 'Wachtwoord',
    signOut: 'Uitloggen',
    signOutFailed:
        'Uitloggen is niet gelukt, dus u bent nog ingelogd. Probeer het zo meteen opnieuw.',
    submit: 'Werkomgeving openen',
    submitting: 'Bezig met inloggen…',
    title: 'Inloggen',
    tooMany: 'Te veel pogingen. Wacht 15 minuten en probeer het opnieuw.',
    wrong: 'Het e-mailadres of wachtwoord klopt niet.',
};
