import type { privacyMessages } from '~/lib/i18n/messages/en/privacy';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchPrivacyMessages: Translated<typeof privacyMessages> = {
    browser: {
        heading: 'In uw eigen browser',
        text: 'Uw browser onthoudt uw kleuren, de indeling van de pagina’s en waar u was in het boek. Bij een lid onthoudt hij ook dat het is ingelogd en wat nog niet is opgeslagen. Er zijn geen cookies voor reclame, en bezoekers worden niet gevolgd.',
    },
    cloudflare: {
        heading: 'Cloudflare',
        text: 'Al het verkeer tussen u en deze website loopt via Cloudflare, een bedrijf in de Verenigde Staten dat de website beschermt en sneller maakt. Cloudflare verwerkt dus uw internetadres, wat u aan de website vraagt en wat u in een formulier verstuurt. Op de contactpagina en de inlogpagina kijkt zijn controle Turnstile naar kenmerken van uw verbinding en uw browser, om mensen van programma’s te onderscheiden. Cloudflare meet ook de bezoeken en hoe snel pagina’s laden, zonder cookies en zonder iemand te volgen. Cloudflare kan dit alles buiten de EU verwerken. Voor doorgifte naar de Verenigde Staten beroept het zich op het EU-US Data Privacy Framework, en voor andere doorgiften op de modelcontractbepalingen van de Europese Commissie.',
    },
    contact: {
        heading: 'Het contactformulier',
        text: 'Uw naam, e-mailadres en bericht komen per e-mail bij ons aan, in onze postbus bij Google. Lettermint verstuurt die e-mail vanuit de EU en bewaart hem 28 dagen. De website zelf bewaart uw bericht alleen tot de e-mail is verstuurd, meestal een paar seconden. Lukt het versturen niet, dan verwijdert zij het bericht na 28 dagen; in een drukke maand kan een bericht tot 59 dagen wachten. Tegen misbruik tellen we een uur lang de berichten van één internetadres.',
    },
    description:
        'Wat Iran Strategic Development over bezoekers en leden bewaart, waar dat staat en hoe lang.',
    faults: {
        heading: 'Fouten en snelheid',
        text: 'Gaat er iets stuk, dan gaat er een melding naar Sentry in de EU met de fout, de pagina, uw soort browser en uw internetadres. Bij een lid staat ook het nummer van het account erin. Van één op de tien bezoeken krijgt Sentry ook hoe snel de pagina’s opengingen. Wat u typte wordt niet meegestuurd, en Sentry neemt uw bezoek niet op. Sentry verwijdert dit alles na 30 dagen.',
    },
    heading: 'Wat we <mark>over u bewaren</mark>',
    lead: 'We bewaren zo weinig mogelijk. Op deze pagina staat wat dat is, waar het staat en hoe lang.',
    members: {
        heading: 'Leden',
        text: 'Van elk lid bewaren we de naam, het e-mailadres en een onleesbaar gemaakte vorm van het wachtwoord, waaruit het wachtwoord niet terug te halen is. Elke keer dat een lid inlogt, noteren we het internetadres en het soort browser. Een lid blijft 30 dagen ingelogd. Elke opgeslagen versie van een tekst draagt de naam van het lid dat haar opsloeg en blijft in de geschiedenis van het boek.',
    },
    place: {
        heading: 'Waar het staat',
        text: 'De website draait op een computer in de EU die we huren en zelf beheren. Elke dag gaat er een versleutelde kopie naar Backblaze in de EU. Een kopie wordt na hoogstens 45 dagen verwijderd. We verkopen niets, en alleen de bedrijven die op deze pagina staan krijgen gegevens van u.',
    },
    rights: {
        heading: 'Uw rechten',
        text: 'U kunt vragen wat we over u bewaren, en dat laten verbeteren of verwijderen. Schrijf naar <address></address>. U kunt ook een klacht indienen bij de privacytoezichthouder van uw land.',
    },
    title: 'Privacy',
};
