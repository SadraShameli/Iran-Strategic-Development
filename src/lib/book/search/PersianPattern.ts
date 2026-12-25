export enum MatchMode {
    Substring = 'substring',
    WholeWord = 'whole-word',
    Exact = 'exact',
}

enum UnitKind {
    Characters = 'characters',
    Separator = 'separator',
}

interface RegexDialect {
    readonly codePoint: (value: number) => string;
}

type Unit =
    | {
          readonly kind: UnitKind.Characters;
          readonly members: readonly string[];
      }
    | { readonly kind: UnitKind.Separator };

const JAVASCRIPT: RegexDialect = {
    codePoint: (value) => String.raw`\u{${hexadecimal(value)}}`,
};

const RUST: RegexDialect = {
    codePoint: (value) => String.raw`\x{${hexadecimal(value)}}`,
};

const PERSIAN_ZERO = 0x6_f0;
const ARABIC_ZERO = 0x6_60;

const EQUIVALENT_CHARACTERS: readonly (readonly string[])[] = [
    ['ی', 'ي', 'ى'],
    ['ک', 'ك'],
    ['ه', 'ۀ', 'ة'],
    ['ا', 'آ', 'أ', 'إ'],
    ['و', 'ؤ'],
    ...Array.from({ length: 10 }, (_, digit) => [
        String(digit),
        String.fromCodePoint(PERSIAN_ZERO + digit),
        String.fromCodePoint(ARABIC_ZERO + digit),
    ]),
];

const EQUIVALENTS = new Map(
    EQUIVALENT_CHARACTERS.flatMap((members) =>
        members.map((character) => [character, members] as const),
    ),
);

const IGNORABLE_RANGES: readonly (readonly [number, number])[] = [
    [0x6_4b, 0x6_5f],
    [0x6_70, 0x6_70],
    [0x6_40, 0x6_40],
    [0x20_0c, 0x20_0c],
];

const IGNORABLE = new RegExp(ignorableClass(JAVASCRIPT), 'u');
const SEPARATOR = /[\s\u{200C}]/u;
const LITERAL_SPACE: readonly string[] = [' ', '\n'];
const LITERAL_SAFE = /[\p{L}\p{N}]/u;
const WORD_CHARACTER = String.raw`[\p{L}\p{M}\p{N}]`;
const MARKS = String.raw`\p{M}*`;
const WORD_BEFORE = String.raw`(?<![\p{L}\p{N}]\p{M}*)`;
const WORD_AFTER = String.raw`(?!\p{M}*[\p{L}\p{N}])`;
const CASELESS = '(?i)';

export class PersianPattern {
    static compile(query: string, mode: MatchMode): null | PersianPattern {
        const units =
            mode === MatchMode.Exact ? literalUnits(query) : foldedUnits(query);
        return units.length === 0 ? null : new PersianPattern(units, mode);
    }

    private constructor(
        private readonly units: readonly Unit[],
        readonly mode: MatchMode,
    ) {}

    private get flags(): string {
        return this.mode === MatchMode.Exact ? 'gu' : 'giu';
    }

    private get typstFlags(): string {
        return this.mode === MatchMode.Exact ? '' : CASELESS;
    }

    private core(dialect: RegexDialect): string {
        const isFolded = this.mode !== MatchMode.Exact;
        return this.units
            .map((unit, index) => {
                if (unit.kind === UnitKind.Separator) {
                    return `${ignorableClass(dialect, String.raw`\s`)}*`;
                }
                const previous = this.units[index - 1];
                const gap =
                    isFolded && previous?.kind === UnitKind.Characters
                        ? `${ignorableClass(dialect)}*`
                        : '';
                return `${gap}${characters(unit.members, dialect)}`;
            })
            .join('');
    }

    occursMoreThan(limit: number, texts: readonly string[]): boolean {
        const pattern = new RegExp(this.core(JAVASCRIPT), this.flags);
        let count = 0;
        for (const text of texts) {
            pattern.lastIndex = 0;
            while (pattern.test(text)) {
                count++;
                if (count > limit) return true;
            }
        }
        return false;
    }

    toRegExp(): RegExp {
        const core = this.core(JAVASCRIPT);
        const source =
            this.mode === MatchMode.WholeWord
                ? `${WORD_BEFORE}(?:${core})${WORD_AFTER}`
                : core;
        return new RegExp(source, this.flags);
    }

    toTypstRegex(): string {
        return `${this.typstFlags}${WORD_CHARACTER}*(?:${this.core(RUST)})${WORD_CHARACTER}*`;
    }

    toTypstWordRegex(): null | string {
        return this.mode === MatchMode.WholeWord
            ? `${this.typstFlags}^${MARKS}(?:${this.core(RUST)})${MARKS}$`
            : null;
    }
}

function characters(members: readonly string[], dialect: RegexDialect): string {
    const escaped = members
        .map((character) => literal(character, dialect))
        .join('');
    return members.length === 1 ? escaped : `[${escaped}]`;
}

function foldedUnits(query: string): Unit[] {
    const units: Unit[] = [];
    for (const character of query) {
        if (SEPARATOR.test(character)) {
            const last = units.at(-1);
            if (last !== undefined && last.kind !== UnitKind.Separator) {
                units.push({ kind: UnitKind.Separator });
            }
        } else if (!IGNORABLE.test(character)) {
            units.push({
                kind: UnitKind.Characters,
                members: EQUIVALENTS.get(character) ?? [character],
            });
        }
    }
    if (units.at(-1)?.kind === UnitKind.Separator) units.pop();
    return units;
}

function hexadecimal(value: number): string {
    return value.toString(16).toUpperCase();
}

function ignorableClass(dialect: RegexDialect, extra = ''): string {
    const ranges = IGNORABLE_RANGES.map(([first, last]) =>
        first === last
            ? dialect.codePoint(first)
            : `${dialect.codePoint(first)}-${dialect.codePoint(last)}`,
    );
    return `[${ranges.join('')}${extra}]`;
}

function literal(character: string, dialect: RegexDialect): string {
    return LITERAL_SAFE.test(character)
        ? character
        : dialect.codePoint(character.codePointAt(0) ?? 0);
}

function literalUnits(query: string): Unit[] {
    return Array.from(query.trim().replaceAll(/\s+/gu, ' '), (character) => ({
        kind: UnitKind.Characters,
        members: character === ' ' ? LITERAL_SPACE : [character],
    }));
}
