import { persianOrdinal } from '~/lib/book/labels';
import { toAsciiDigits, toPersianDigits } from '~/lib/book/persian';
import { EntryKind } from '~/lib/book/snapshot';

export interface BookReference {
    readonly index: number;
    readonly kind: EntryKind.Chapter | EntryKind.Part;
    readonly number: number;
    readonly text: string;
}

const HIGHEST_READ_ORDINAL = 1000;
const MOST_ORDINAL_WORDS = 7;
const WORD = String.raw`[\p{L}\p{M}\p{N}\u{200C}]+`;
const MENTION = new RegExp(
    String.raw`(?<![\p{L}\p{M}\u{200C}])(فصل|بخش)\s*(${WORD})(?![\p{L}\p{M}\p{N}\u{200C}])(?=([\-–—]\p{N})?)(?=((?:\s+${WORD}){0,${MOST_ORDINAL_WORDS - 1}}))`,
    'gu',
);
const WHITESPACE = /\s+/u;
const DIGITS = /^[0-9۰-۹٠-٩]+$/u;
const ALIASES: readonly (readonly [string, number])[] = [
    ['اول', 1],
    ['یکم', 1],
    ['هیجدهم', 18],
];
const KINDS: Readonly<Record<string, EntryKind.Chapter | EntryKind.Part>> = {
    بخش: EntryKind.Part,
    فصل: EntryKind.Chapter,
};

const known: { ordinals?: ReadonlyMap<string, number> } = {};

export function referencesIn(text: string): BookReference[] {
    return Array.from(text.matchAll(MENTION), (match) => {
        const kind = KINDS[match[1] ?? ''];
        if (isSectionNumber(kind, match[2] ?? '', match[3])) return [];
        const words = [
            match[2] ?? '',
            ...(match[4] ?? '').split(WHITESPACE).filter((word) => word !== ''),
        ];
        for (let count = words.length; count > 0; count -= 1) {
            const phrase = words.slice(0, count).join(' ');
            const number = numberOf(phrase);
            if (number !== null && kind !== undefined) {
                return [
                    {
                        index: match.index,
                        kind,
                        number,
                        text: `${match[1] ?? ''} ${DIGITS.test(phrase) ? toPersianDigits(number) : phrase}`,
                    },
                ];
            }
        }
        return [];
    }).flat();
}

function isSectionNumber(
    kind: EntryKind.Chapter | EntryKind.Part | undefined,
    word: string,
    dashedNumber: string | undefined,
): boolean {
    return (
        kind === EntryKind.Part &&
        dashedNumber !== undefined &&
        DIGITS.test(word)
    );
}

function numberOf(phrase: string): null | number {
    if (DIGITS.test(phrase)) return Number(toAsciiDigits(phrase));
    known.ordinals ??= new Map([
        ...Array.from(
            { length: HIGHEST_READ_ORDINAL + 1 },
            (_, number) => [persianOrdinal(number), number] as const,
        ),
        ...ALIASES,
    ]);
    return known.ordinals.get(phrase) ?? null;
}
