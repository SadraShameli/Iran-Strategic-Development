import type { CompiledMessage } from '@eloqnt/icu-minify/format';

import formatCompiled from '@eloqnt/icu-minify/format';
import { describe, expect, it } from 'vitest';

import { compiledMessagesIn } from '~/lib/i18n/compiledMessages';
import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';
import { textIn } from '~/lib/i18n/textIn';

const FORMATTERS = {
    getDateTimeFormat: (
        ...options: ConstructorParameters<typeof Intl.DateTimeFormat>
    ) => new Intl.DateTimeFormat(...options),
    getNumberFormat: (
        ...options: ConstructorParameters<typeof Intl.NumberFormat>
    ) => new Intl.NumberFormat(...options),
    getPluralRules: (
        ...options: ConstructorParameters<typeof Intl.PluralRules>
    ) => new Intl.PluralRules(...options),
};

describe('the texts as the site gets them', () => {
    it.each(LOCALES)('have the same names as the catalogue in %s', (locale) => {
        const groupsOf = (texts: object) =>
            Object.entries(texts).map(([name, group]: [string, object]) => [
                name,
                Object.keys(group),
            ]);

        expect(groupsOf(compiledMessagesIn(locale))).toEqual(
            groupsOf(messagesIn(locale)),
        );
        expect(compiledMessagesIn(locale)).toBe(compiledMessagesIn(locale));
    });

    it.each(LOCALES)('can be sent to the browser in %s', (locale) => {
        const isPlain = (value: unknown): boolean =>
            typeof value !== 'object' ||
            value === null ||
            ((Array.isArray(value) ||
                Object.getPrototypeOf(value) === Object.prototype) &&
                Object.values(value).every((inner) => isPlain(inner)));

        expect(isPlain(compiledMessagesIn(locale))).toBe(true);
    });

    it('stay plain where nothing is filled in', () => {
        expect(compiledMessagesIn(Locale.Persian).common.close).toBe(
            messagesIn(Locale.Persian).common.close,
        );
    });

    it.each(LOCALES)('say the same as the catalogue in %s', (locale) => {
        const values = { count: 2, value: '2' };

        expect(
            formatCompiled(
                compiledMessagesIn(locale).common.format
                    .hoursAgo as unknown as CompiledMessage,
                locale,
                values,
                { formatters: FORMATTERS },
            ),
        ).toBe(textIn(locale, 'common.format')('hoursAgo', values));
    });
});
