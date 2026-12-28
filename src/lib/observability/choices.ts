import { DUTCH_WORDS } from '~/lib/i18n/addressWords';
import { LOCALES } from '~/lib/i18n/Locale';
import { hasOwnWords, splitLocale } from '~/lib/i18n/localePath';

const FOLDERS: ReadonlyMap<string, string> = new Map([
    ['/', '/[locale]'],
    ...['contact', 'privacy', ...DUTCH_WORDS.keys()].map(
        (word) => [`/${word}`, `/[locale]/${word}`] as const,
    ),
]);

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
    routeOf: (address: string): string | undefined =>
        hasOwnWords(address)
            ? FOLDERS.get(splitLocale(address).pathname)
            : undefined,
} as const;
