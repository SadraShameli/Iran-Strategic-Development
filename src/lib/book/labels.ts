import { HALF_SPACE } from '~/lib/book/characters';
import { textDirection } from '~/lib/book/textDirection';
import { type Named, ownLabel, ownTitle } from '~/lib/book/translations';
import { isolated } from '~/lib/i18n/bidi';

export const PERSIAN_ORDINALS: readonly string[] = [
    'نخست',
    'دوم',
    'سوم',
    'چهارم',
    'پنجم',
    'ششم',
    'هفتم',
    'هشتم',
    'نهم',
    'دهم',
    'یازدهم',
    'دوازدهم',
    'سیزدهم',
    'چهاردهم',
    'پانزدهم',
    'شانزدهم',
    'هفدهم',
    'هجدهم',
    'نوزدهم',
    'بیستم',
];

const ZERO = 'صفر';
const TEN = 10;
const TWENTY = 20;
const HUNDRED = 100;
const THOUSAND = 1000;
const COMPOUND_JOINER = `${HALF_SPACE}و`;
const GROUP_JOINER = ' و ';
const ORDINAL_SUFFIX = 'م';
const ORDINAL_SUFFIX_AFTER_YEH = `${HALF_SPACE}ام`;

const ONES: readonly string[] = [
    '',
    'یک',
    'دو',
    'سه',
    'چهار',
    'پنج',
    'شش',
    'هفت',
    'هشت',
    'نه',
];

const TEENS: readonly string[] = [
    'ده',
    'یازده',
    'دوازده',
    'سیزده',
    'چهارده',
    'پانزده',
    'شانزده',
    'هفده',
    'هجده',
    'نوزده',
];

const HUNDREDS: readonly string[] = [
    '',
    'صد',
    'دویست',
    'سیصد',
    'چهارصد',
    'پانصد',
    'ششصد',
    'هفتصد',
    'هشتصد',
    'نهصد',
];

const SCALES: readonly (readonly [number, string])[] = [
    [1_000_000_000_000, 'تریلیون'],
    [1_000_000_000, 'میلیارد'],
    [1_000_000, 'میلیون'],
    [THOUSAND, 'هزار'],
];

const UNIT_ORDINALS: readonly string[] = [
    '',
    'یکم',
    'دوم',
    'سوم',
    'چهارم',
    'پنجم',
    'ششم',
    'هفتم',
    'هشتم',
    'نهم',
];

const TENS: readonly string[] = [
    '',
    'ده',
    'بیست',
    'سی',
    'چهل',
    'پنجاه',
    'شصت',
    'هفتاد',
    'هشتاد',
    'نود',
];

const TENS_ORDINALS: readonly string[] = [
    '',
    'دهم',
    'بیستم',
    `سی${HALF_SPACE}ام`,
    'چهلم',
    'پنجاهم',
    'شصتم',
    'هفتادم',
    'هشتادم',
    'نودم',
];

const ORDINAL_ENTRIES: readonly (readonly [string, number])[] = [
    ...PERSIAN_ORDINALS.map((word, index) => [word, index + 1] as const),
    ['اول', 1],
    ['هیجدهم', 18],
];

const ORDINAL_VALUES: ReadonlyMap<string, number> = new Map(ORDINAL_ENTRIES);

export const PERSIAN_ORDINAL_PATTERN = ORDINAL_ENTRIES.map(([word]) => word)
    .toSorted((a, b) => b.length - a.length)
    .join('|');

export function chapterLabel(number: number): string {
    return `فصل ${persianOrdinal(number)}`;
}

export function entryName({
    label,
    title,
}: Readonly<{ label: string; title: string }>): string {
    if (label === '' || title === '') return title || label;
    return textDirection(label) === textDirection(title)
        ? `${label}: ${title}`
        : `${isolated(label)}: ${isolated(title)}`;
}

export function entryTitle({
    label,
    title,
}: Readonly<{ label: string; title: string }>): string {
    return title || label;
}

export function parsePersianOrdinal(word: string): null | number {
    return ORDINAL_VALUES.get(word) ?? null;
}

export function partLabel(number: number): string {
    return `بخش ${persianOrdinal(number)}`;
}

export function searchedNames(entry: Named): readonly string[] {
    return [
        entryName(entry),
        entryName({ label: ownLabel(entry), title: ownTitle(entry) }),
    ];
}

export function persianOrdinal(number: number): string {
    if (!Number.isSafeInteger(number) || number < 0) {
        throw new RangeError(
            `An ordinal needs a whole number from zero up, got ${number}`,
        );
    }
    if (number === 0) return ZERO;
    if (number < HUNDRED) return ordinalBelowHundred(number, true);
    const rest = number % HUNDRED;
    return rest === 0
        ? withOrdinalSuffix(cardinal(number))
        : `${cardinal(number - rest)}${GROUP_JOINER}${ordinalBelowHundred(rest, false)}`;
}

function cardinal(number: number): string {
    const groups: string[] = [];
    let rest = number;
    for (const [value, word] of SCALES) {
        if (rest < value) continue;
        const count = Math.floor(rest / value);
        rest %= value;
        groups.push(
            count === 1 && value === THOUSAND
                ? word
                : `${cardinal(count)} ${word}`,
        );
    }
    if (rest > 0) groups.push(cardinalBelowThousand(rest));
    return groups.join(GROUP_JOINER);
}

function cardinalBelowHundred(number: number): string {
    if (number < TEN) return ONES[number] ?? '';
    if (number < TWENTY) return TEENS[number - TEN] ?? '';
    const unit = number % TEN;
    const tens = TENS[Math.floor(number / TEN)] ?? '';
    return unit === 0 ? tens : `${tens}${GROUP_JOINER}${ONES[unit] ?? ''}`;
}

function cardinalBelowThousand(number: number): string {
    const rest = number % HUNDRED;
    return [
        HUNDREDS[Math.floor(number / HUNDRED)] ?? '',
        rest === 0 ? '' : cardinalBelowHundred(rest),
    ]
        .filter((part) => part !== '')
        .join(GROUP_JOINER);
}

function ordinalBelowHundred(number: number, isAlone: boolean): string {
    if (number === 1 && !isAlone) return UNIT_ORDINALS[1] ?? '';
    const listed = PERSIAN_ORDINALS[number - 1];
    if (listed !== undefined) return listed;
    const ten = Math.floor(number / TEN);
    const unit = number % TEN;
    return unit === 0
        ? (TENS_ORDINALS[ten] ?? '')
        : `${TENS[ten] ?? ''}${COMPOUND_JOINER}${UNIT_ORDINALS[unit] ?? ''}`;
}

function withOrdinalSuffix(phrase: string): string {
    const words = phrase.split(' ');
    const last = words.pop() ?? '';
    const ordinal = last.endsWith('ی')
        ? `${last}${ORDINAL_SUFFIX_AFTER_YEH}`
        : `${last}${ORDINAL_SUFFIX}`;
    return [...words, ordinal].join(' ');
}
