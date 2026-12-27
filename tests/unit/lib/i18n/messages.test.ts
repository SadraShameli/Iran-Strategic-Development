import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';

const BRACE = /[{}]/gu;
const PLACEHOLDER = /\{\s*(\w+)\s*(?:,\s*(\w+))?/uy;
const TAG = /<\/?(\w+)\s*\/?>/gu;
const ARABIC_LETTERS = /[يكةى]/u;
const DASHES = /—|\s--\s/u;
const NUMBER_RANGE = /\}\s*[-–]\s*\{/u;
const QUOTED = /[«“](?<inside>[^«»“”]*)[»”]/gu;
const ISOLATED =
    /[\u{2066}-\u{2068}](?<inside>[^\u{2066}-\u{2069}]*)\u{2069}/gu;
const ARABIC_SCRIPT = /\p{Script=Arabic}/u;
const TEXT_VALUE =
    /\{(?:author|code|entry|file|name|now|query|reference|target|text|title)\}/u;
const FOREIGN_QUOTES = /[«»]/u;
const LATIN_QUOTES = /[“”]/u;
const TECHNICAL_WORDS =
    /book\.yml|\bHTML\b|\bHTTP\b|\bMarkdown\b|\bTypst\b|میلی‌ثانیه|\bms\b/u;
const WORDS_OF_A_COMPUTER =
    /\b(?:[Bb]estand(?:en)?|(?<!\{)[Ff]iles?(?![:}])|[Ss]ervers?)\b|پرونده|سرور|واگرد/u;
const LATIN_BEFORE_PERSIAN =
    /(?:^|[.؟؛]\s+)\p{Script=Latin}.*\p{Script=Arabic}|\p{Lu}{2,}\s+[{\p{Nd}]/u;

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

function keysWhere(
    locale: Locale,
    isWrong: (message: string) => boolean,
): string[] {
    return [...flatMessages(locale)]
        .filter(([, message]) => isWrong(message))
        .map(([key]) => key);
}

function outsideIsolates(message: string): string {
    return message.replaceAll(ISOLATED, '');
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

const ONE_WORD_FOR_ONE_ACTION = [
    ['editor.edits.undo', 'editor.search.undo', 'editor.toolbar.undo'],
    [
        'access.otherMember.typed.submit',
        'editor.draft.discard',
        'editor.draft.discardQuestion.submit',
        'editor.entry.typed.submit',
    ],
    [
        'dashboard.navigator.clearSearch',
        'research.search.clear',
        'search.results.clear',
        'table.clear',
    ],
    ['book.shortcuts.leaveFullscreen', 'book.toolbar.exitFullscreen'],
    ['checks.draft.goToLine', 'editor.goToLine.label'],
    [
        'editor.menu.startWriting',
        'editor.picker.startWriting',
        'overview.table.startWriting',
    ],
    [
        'dashboard.navigator.noChapters',
        'dashboard.outline.empty',
        'overview.table.empty',
        'search.palette.empty',
    ],
];

const BRAND_NAMES = new Set(['common.site.name']);
const LEFT_TO_RIGHT = LOCALES.filter((locale) => locale !== Locale.Persian);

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
                return !isSame;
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

    it.each(LOCALES)('write ranges in words in %s', (locale) => {
        expect(
            keysWhere(locale, (message) => NUMBER_RANGE.test(message)),
        ).toEqual([]);
    });

    it.each(LEFT_TO_RIGHT)('use curly quote marks in %s', (locale) => {
        expect(
            keysWhere(locale, (message) => FOREIGN_QUOTES.test(message)),
        ).toEqual([]);
    });

    it('use guillemets in Persian', () => {
        expect(
            keysWhere(Locale.Persian, (message) => LATIN_QUOTES.test(message)),
        ).toEqual([]);
    });

    it.each(LOCALES)('isolate every value between quotes in %s', (locale) => {
        expect(
            keysWhere(locale, (message) =>
                message
                    .matchAll(QUOTED)
                    .some(({ groups }) =>
                        outsideIsolates(groups?.inside ?? '').includes('{'),
                    ),
            ),
        ).toEqual([]);
    });

    it.each(LOCALES)('isolate every title and name in %s', (locale) => {
        expect(
            keysWhere(locale, (message) =>
                TEXT_VALUE.test(outsideIsolates(message)),
            ),
        ).toEqual([]);
    });

    it.each(LEFT_TO_RIGHT)('isolate Persian words in %s', (locale) => {
        expect(
            keysWhere(locale, (message) =>
                ARABIC_SCRIPT.test(outsideIsolates(message)),
            ),
        ).toEqual([]);
    });

    it.each(LOCALES)('keep technical words from the writer in %s', (locale) => {
        expect(
            keysWhere(locale, (message) => TECHNICAL_WORDS.test(message)),
        ).toEqual([]);
    });

    it.each(LOCALES)('speak of texts and the website in %s', (locale) => {
        expect(
            keysWhere(locale, (message) => WORDS_OF_A_COMPUTER.test(message)),
        ).toEqual([]);
    });

    it.each(LOCALES)('call one action by one name in %s', (locale) => {
        const texts = flatMessages(locale);
        const names = ONE_WORD_FOR_ONE_ACTION.map((keys) => [
            ...new Set(keys.map((key) => texts.get(key))),
        ]);
        expect(names.filter((found) => found.length !== 1)).toEqual([]);
    });

    it('keep a Latin word at the start of a Persian sentence', () => {
        expect(
            keysWhere(Locale.Persian, (message) =>
                LATIN_BEFORE_PERSIAN.test(outsideIsolates(message)),
            ),
        ).toEqual([]);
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
