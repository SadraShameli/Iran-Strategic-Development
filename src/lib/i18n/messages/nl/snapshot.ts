import type { snapshotMessages } from '~/lib/i18n/messages/en/snapshot';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchSnapshotMessages: Translated<typeof snapshotMessages> = {
    empty: {
        missing: 'Nog geen PDF',
        missingHint:
            'De PDF wordt gemaakt van de opgeslagen tekst. Deze pagina wordt vanzelf gevuld.',
        signedOut: 'U bent niet meer ingelogd',
        signedOutHint: 'Log opnieuw in, dan gaat deze pagina vanzelf verder.',
        unreachable: 'Geen verbinding',
        unreachableHint:
            'De site reageert niet. Deze pagina maakt vanzelf opnieuw verbinding.',
    },
    title: 'Boek',
};
