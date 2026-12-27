import type { problemMessages } from '~/lib/i18n/messages/en/problem';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchProblemMessages: Translated<typeof problemMessages> = {
    errorHint: 'Probeer het opnieuw. Blijft het misgaan, kom dan later terug.',
    errorNumber: 'Foutnummer: {number}',
    errorTitle: 'Er is iets misgegaan',
    home: 'Naar de startpagina',
    missingHint:
        'Misschien is het adres gewijzigd, of heeft de pagina nooit bestaan.',
    missingTitle: 'Deze pagina bestaat niet',
    overview: 'Naar het overzicht',
    retry: 'Opnieuw proberen',
};
