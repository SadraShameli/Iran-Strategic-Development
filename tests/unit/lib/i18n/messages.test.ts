import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';

const BRACE = /[{}]/gu;
const PLACEHOLDER = /\{\s*(\w+)\s*(?:,\s*(\w+))?/uy;
const TAG = /<\/?(\w+)\s*\/?>/gu;
const ARABIC_LETTERS = /[يكةى]/u;
const DASHES = /—|\s--\s/u;

type FlatMessages = ReadonlyMap<string, string>;

function flatMessages(locale: Locale): FlatMessages {
    return new Map(flatten(messagesIn(locale)));
}

function flatten(source: object, prefix = ''): [string, string][] {
    return Object.entries(source).flatMap(([key, value]: [string, unknown]) => {
        const path = prefix === '' ? key : `${prefix}.${key}`;
        if (typeof value === 'string') return [[path, value]];
        if (typeof value === 'object' && value !== null) {
            return flatten(value, path);
        }
        throw new TypeError(`${path} is neither text nor a group`);
    });
}

function placeholders(message: string): string[] {
    const found = new Set<string>();
    let depth = 0;
    for (const { 0: brace, index } of message.matchAll(BRACE)) {
        if (brace === '}') {
            depth -= 1;
            continue;
        }
        if (depth % 2 === 0) {
            PLACEHOLDER.lastIndex = index;
            const [, name = '', type = ''] = PLACEHOLDER.exec(message) ?? [];
            found.add(`${name}:${type}`);
        }
        depth += 1;
    }
    return sorted(found);
}

function sorted(texts: Iterable<string>): string[] {
    return [...texts].toSorted((a, b) => a.localeCompare(b));
}

function tags(message: string): string[] {
    return sorted(new Set(message.matchAll(TAG).map(([, name = '']) => name)));
}

const english = flatMessages(Locale.English);
const persian = flatMessages(Locale.Persian);
const TRANSLATIONS = LOCALES.filter((locale) => locale !== Locale.English);

const REASON_ONLY = '{reason}';
const BRAND_NAMES = new Set(['common.site.name', 'common.site.nameLead']);

describe('the message catalogs', () => {
    it.each(TRANSLATIONS)('hold the same keys in %s', (locale) => {
        expect(sorted(flatMessages(locale).keys())).toEqual(
            sorted(english.keys()),
        );
    });

    it.each(TRANSLATIONS)('take the same values and tags in %s', (locale) => {
        const translation = flatMessages(locale);
        const mismatched = [...english]
            .filter(([key, message]) => {
                const translated = translation.get(key) ?? '';
                const isSame =
                    placeholders(message).join(',') ===
                        placeholders(translated).join(',') &&
                    tags(message).join(',') === tags(translated).join(',');
                return !isSame && message !== REASON_ONLY;
            })
            .map(([key]) => key);
        expect(mismatched).toEqual([]);
    });

    it.each(LOCALES)('leave no empty text in %s', (locale) => {
        const empty = [...flatMessages(locale)]
            .filter(([, message]) => message.trim() === '')
            .map(([key]) => key);
        expect(empty).toEqual([]);
    });

    it('write Persian with Persian letters', () => {
        const wrong = [...persian]
            .filter(([, message]) => ARABIC_LETTERS.test(message))
            .map(([key]) => key);
        expect(wrong).toEqual([]);
    });

    it.each(LOCALES)('use no long dashes in %s', (locale) => {
        const wrong = [...flatMessages(locale)]
            .filter(([, message]) => DASHES.test(message))
            .map(([key]) => key);
        expect(wrong).toEqual([]);
    });

    it.each(TRANSLATIONS)('translate instead of copying in %s', (locale) => {
        const words = /\p{Script=Latin}{3,}\s+\p{Script=Latin}{3,}/u;
        const copied = [...flatMessages(locale)]
            .filter(
                ([key, message]) =>
                    !(locale === Locale.Dutch && BRAND_NAMES.has(key)) &&
                    message === english.get(key) &&
                    words.test(message),
            )
            .map(([key]) => key);
        expect(copied).toEqual([]);
    });

    it.each(LOCALES)('parse as ICU messages in %s', (locale) => {
        const failures: string[] = [];
        for (const [key, message] of flatMessages(locale)) {
            const t = createTranslator({
                locale,
                messages: { message },
                onError: (error) => {
                    if (error.originalMessage?.includes('was not provided')) {
                        return;
                    }
                    failures.push(`${key}: ${error.message}`);
                },
            });
            t.markup('message', new Proxy({}, valuesFor(message)));
        }
        expect(failures).toEqual([]);
    });
});

function valuesFor(message: string): ProxyHandler<object> {
    const tagNames = new Set(tags(message));
    return {
        get: (_, name) =>
            typeof name === 'string' && tagNames.has(name)
                ? (chunks: string) => chunks
                : 1,
        getOwnPropertyDescriptor: () => ({
            configurable: true,
            enumerable: true,
        }),
        has: () => true,
        ownKeys: (target) => Reflect.ownKeys(target),
    };
}
