import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    KIND_HEADINGS,
    researchFilePath,
} from '~/lib/book/corpus/researchArchive';
import { isContentBlock, parseMarkdownBlocks } from '~/lib/book/markdown';
import { researchIdOf } from '~/lib/book/research/researchDocument';
import { BlockKind } from '~/lib/book/snapshot';

export interface ResearchIndex {
    readonly kinds: readonly ResearchKindGroup[];
}

export interface ResearchIndexEntry {
    readonly file: string;
    readonly id: string;
    readonly kind: DocumentKind;
    readonly parts: readonly ResearchPart[];
    readonly title: string;
    readonly words: number;
}

export interface ResearchKindGroup {
    readonly documents: readonly ResearchIndexEntry[];
    readonly kind: DocumentKind;
    readonly label: string;
}

export interface ResearchPart {
    readonly end: number;
    readonly start: number;
    readonly title: string;
}

interface EntryDraft extends Omit<ResearchIndexEntry, 'parts'> {
    readonly parts: ResearchPart[];
}

interface GroupDraft {
    readonly documents: EntryDraft[];
    readonly kind: DocumentKind;
    readonly label: string;
}

const KIND_GROUP_LEVEL = 2;
const DOCUMENT_LEVEL = 3;
const HEADING_MARKS = /^#{1,6}[\t ]+/u;
const LIST_MARK = /^[*+-][\t ]+/u;
const KIND_LABEL = /^(.+?) \([\d,]+\)$/u;
const DOCUMENT_TITLE = /^«(.*)»$/u;
const DOCUMENT_FILE = /^`([^`]+)` · ([\d,]+) words$/u;
const DOCUMENT_PART = /^lines (\d+)–(\d+): (.*)$/u;
const ESCAPED_CHARACTER = /\\([\\`*_[\]<|])/gu;
const THOUSANDS = /,/gu;

const KINDS_BY_LABEL: ReadonlyMap<string, DocumentKind> = new Map(
    Object.values(DocumentKind).map((kind) => [KIND_HEADINGS[kind], kind]),
);

export function parseResearchIndex(markdown: string): ResearchIndex {
    const groups: GroupDraft[] = [];
    let group: GroupDraft | null = null;
    let title: null | string = null;
    let entry: EntryDraft | null = null;
    const blocks = parseMarkdownBlocks(markdown);
    for (const block of blocks) {
        if (!isContentBlock(block)) continue;
        const source = block.source.trim();
        if (
            block.kind === BlockKind.Heading &&
            block.level === KIND_GROUP_LEVEL
        ) {
            group = groupOf(source.replace(HEADING_MARKS, ''));
            if (group !== null) groups.push(group);
            title = null;
            entry = null;
        } else if (
            block.kind === BlockKind.Heading &&
            block.level === DOCUMENT_LEVEL
        ) {
            title =
                DOCUMENT_TITLE.exec(source.replace(HEADING_MARKS, ''))?.[1] ??
                null;
            entry = null;
        } else if (
            group !== null &&
            title !== null &&
            block.kind === BlockKind.Paragraph
        ) {
            entry = entryOf(group.kind, unescaped(title), source);
            if (entry !== null) group.documents.push(entry);
            title = null;
        } else if (entry !== null && block.kind === BlockKind.ListItem) {
            const part = partOf(source.replace(LIST_MARK, ''));
            if (part !== null) entry.parts.push(part);
        }
    }
    return { kinds: groups.filter((draft) => draft.documents.length > 0) };
}

export function researchIndexOf(
    entries: readonly Omit<ResearchIndexEntry, 'file'>[],
): ResearchIndex {
    return {
        kinds: Object.values(DocumentKind)
            .map((kind) => ({
                documents: entries
                    .filter((entry) => entry.kind === kind)
                    .map((entry) => ({
                        ...entry,
                        file: researchFilePath(entry.id),
                    })),
                kind,
                label: KIND_HEADINGS[kind],
            }))
            .filter(({ documents }) => documents.length > 0),
    };
}

function countOf(digits: string): number {
    return Number(digits.replaceAll(THOUSANDS, ''));
}

function entryOf(
    kind: DocumentKind,
    title: string,
    source: string,
): EntryDraft | null {
    const [, file = '', words = ''] = DOCUMENT_FILE.exec(source) ?? [];
    const id = researchIdOf(file);
    return id === null
        ? null
        : { file, id, kind, parts: [], title, words: countOf(words) };
}

function groupOf(heading: string): GroupDraft | null {
    const label = KIND_LABEL.exec(heading)?.[1];
    const kind = label === undefined ? undefined : KINDS_BY_LABEL.get(label);
    return label === undefined || kind === undefined
        ? null
        : { documents: [], kind, label };
}

function partOf(item: string): null | ResearchPart {
    const match = DOCUMENT_PART.exec(item);
    if (match === null) return null;
    const [, start = '', end = '', title = ''] = match;
    return { end: Number(end), start: Number(start), title: unescaped(title) };
}

function unescaped(text: string): string {
    return text.replaceAll(ESCAPED_CHARACTER, '$1');
}
