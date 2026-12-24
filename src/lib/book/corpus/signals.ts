interface Leftovers {
    readonly notes: SampledCount;
    readonly pasted: SampledCount;
}

interface SampledCount {
    readonly count: number;
    readonly samples: readonly string[];
}

const MAX_SAMPLES = 3;
const SAMPLE_LENGTH = 90;
export const SEPARATOR_REACH = 3;

const SEPARATOR = /^[\s*_]*[-—–ـ]{5,}[\s*_]*$/u;
const IMPERATIVE = /(?:^|\s)(?:کن|بکن|بنویس|بده)(?=$|[\s.!?؟:،؛])/u;
const NOTE = /^\S{0,3}?این نسخه(?!\p{L})/u;

class SampleCollector {
    private count = 0;
    private readonly samples: string[] = [];

    add(text: string): void {
        this.count++;
        if (this.samples.length >= MAX_SAMPLES) return;
        const sample = snippet(text);
        if (!this.samples.includes(sample)) this.samples.push(sample);
    }

    result(): SampledCount {
        return { count: this.count, samples: this.samples };
    }
}

export function findLeftovers(texts: readonly string[]): Leftovers {
    const pasted = new SampleCollector();
    for (const index of afterSeparators(texts)) {
        const text = texts[index] ?? '';
        if (isPastedText(text)) pasted.add(text);
    }
    const notes = new SampleCollector();
    for (const text of texts) {
        if (isLeftoverNote(text)) notes.add(text);
    }
    return { notes: notes.result(), pasted: pasted.result() };
}

export function isLeftoverNote(text: string): boolean {
    return NOTE.test(text);
}

export function isPastedText(text: string): boolean {
    return IMPERATIVE.test(text);
}

export function isSeparator(text: string): boolean {
    return SEPARATOR.test(text);
}

export function snippet(text: string, maxLength = SAMPLE_LENGTH): string {
    const characters = Array.from(text);
    return characters.length <= maxLength
        ? characters.join('')
        : `${characters.slice(0, maxLength).join('').trimEnd()}…`;
}

function afterSeparators(texts: readonly string[]): number[] {
    const indexes = new Set<number>();
    for (const [index, text] of texts.entries()) {
        if (!isSeparator(text)) continue;
        for (let offset = 1; offset <= SEPARATOR_REACH; offset++) {
            const candidate = index + offset;
            if (
                candidate < texts.length &&
                !isSeparator(texts[candidate] ?? '')
            ) {
                indexes.add(candidate);
            }
        }
    }
    return [...indexes].toSorted((a, b) => a - b);
}
