import type { tableMessages } from '~/lib/i18n/messages/en/table';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchTableMessages: Translated<typeof tableMessages> = {
    clear: 'Zoekopdracht wissen',
    next: 'Volgende pagina',
    noMatches: 'Niets gevonden',
    noMatchesHint: 'Probeer een ander woord of verwijder een filter.',
    page: 'Pagina {page}',
    pages: 'Pagina’s: {table}',
    previous: 'Vorige pagina',
    reset: 'Filters wissen',
    rowsPerPage: 'Rijen per pagina',
    showing: '{start}–{end} van {total}',
};
