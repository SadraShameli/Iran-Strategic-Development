import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';

const BRACE = /[{}]/gu;
const PLACEHOLDER = /\{\s*(\w+)\s*(?:,\s*(\w+))?/uy;
const TAG = /<\/?(\w+)\s*\/?>/gu;
const PERSIAN = /\p{Script=Arabic}/u;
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

const REASON_ONLY = '{reason}';

describe('the message catalogs', () => {
    it('hold the same keys in every language', () => {
        expect(sorted(persian.keys())).toEqual(sorted(english.keys()));
    });

    it('take the same values and tags in every language', () => {
        const mismatched = [...english]
            .filter(([key, message]) => {
                const translated = persian.get(key) ?? '';
                const isSame =
                    placeholders(message).join(',') ===
                        placeholders(translated).join(',') &&
                    tags(message).join(',') === tags(translated).join(',');
                return !isSame && message !== REASON_ONLY;
            })
            .map(([key]) => key);
        expect(mismatched).toEqual([]);
    });

    it('leave no empty text', () => {
        const empty = [...english, ...persian]
            .filter(([, message]) => message.trim() === '')
            .map(([key]) => key);
        expect(empty).toEqual([]);
    });

    it('write Persian with Persian letters and no long dashes', () => {
        const wrong = [...persian]
            .filter(
                ([, message]) =>
                    ARABIC_LETTERS.test(message) || DASHES.test(message),
            )
            .map(([key]) => key);
        expect(wrong).toEqual([]);
        expect(
            [...english].filter(([, message]) => DASHES.test(message)),
        ).toEqual([]);
    });

    it('translate instead of copying the English text', () => {
        const words = /\p{Script=Latin}{3,}\s+\p{Script=Latin}{3,}/u;
        const copied = [...persian]
            .filter(
                ([key, message]) =>
                    message === english.get(key) &&
                    words.test(message) &&
                    !PERSIAN.test(message),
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
