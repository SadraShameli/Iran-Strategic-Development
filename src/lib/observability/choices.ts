import { DUTCH_WORDS } from '~/lib/i18n/addressWords';
import { LOCALES } from '~/lib/i18n/Locale';

export const CHOICES = {
    addressWords: [
        ...LOCALES,
        ...[...DUTCH_WORDS].flat(),
        'auth',
        'build',
        'chapters',
        'check',
        'contact',
        'content',
        'diff',
        'document',
        'export',
        'highlight',
        'history',
        'index',
        'missing',
        'pdf',
        'privacy',
        'restore',
        'snapshot',
        'start',
        'structure',
    ],
    hasWords: false,
} as const;
