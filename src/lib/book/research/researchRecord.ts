import type { ResearchIndexEntry } from '~/lib/book/research/researchIndex';

import { compareText } from '~/lib/book/compareText';
import { DocumentKind } from '~/lib/book/corpus/enums';

export interface ResearchRecord extends Omit<ResearchIndexEntry, 'file'> {
    readonly text: string;
}

const KIND_ORDER = Object.values(DocumentKind);

export function inIndexOrder(
    records: readonly ResearchRecord[],
): ResearchRecord[] {
    return records.toSorted(
        (a, b) =>
            KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
            compareText(a.id, b.id),
    );
}

export function researchFingerprint(record: ResearchRecord): string {
    const { kind, parts, text, title, words } = record;
    return JSON.stringify([
        kind,
        title,
        words,
        parts.map((part) => [part.start, part.end, part.title]),
        text,
    ]);
}
