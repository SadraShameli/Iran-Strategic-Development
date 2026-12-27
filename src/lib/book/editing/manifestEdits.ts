import {
    Document,
    isMap,
    isScalar,
    isSeq,
    parseDocument,
    YAMLMap,
    type YAMLSeq,
} from 'yaml';

import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import {
    alreadyWritten,
    cannotRename,
    type EditRefusal,
    entryGone,
    manifestInvalid,
    manifestWouldBreak,
    nextToItself,
    noChapterList,
    noContents,
    notWritten,
    topLevelOnly,
    writtenInFile,
} from '~/lib/book/editing/editRefusals';
import {
    type EntryRef,
    type Placement,
    PlacementPosition,
} from '~/lib/book/editing/structureEdits';
import { type BookManifest, parseManifest } from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';

export type EditResult =
    | (EditRefusal & { readonly ok: false })
    | { readonly ok: true; readonly text: string };

export type ListedEntry =
    | {
          readonly file?: string;
          readonly kind: EntryKind.Chapter;
          readonly title: string;
      }
    | {
          readonly file?: string;
          readonly kind: EntryKind.Note;
          readonly label: string;
          readonly title: string;
      }
    | { readonly kind: EntryKind.Part; readonly title: string };

type Change = (book: EditableBook) => EditRefusal | null;

interface Destination {
    readonly anchor: unknown;
    readonly isAfter: boolean;
    readonly sequence: YAMLSeq;
}

interface Located {
    readonly node: unknown;
    readonly sequence: YAMLSeq;
}

const FIRST_CHAPTER = 0;
const STRINGIFY_OPTIONS = { indent: 4, lineWidth: 0 };

class EditableBook {
    constructor(
        readonly document: Document,
        readonly manifest: BookManifest,
    ) {}

    private sequenceAt(path: readonly (number | string)[]): null | YAMLSeq {
        const node: unknown = this.document.getIn(path, true);
        return isSeq(node) ? node : null;
    }

    destination(
        kind: EntryKind,
        placement: Placement,
    ): Destination | EditRefusal {
        if (placement.position === PlacementPosition.End) {
            if (placement.part === undefined) {
                const contents = this.sequenceAt(['contents']);
                return contents === null
                    ? noContents()
                    : { anchor: null, isAfter: true, sequence: contents };
            }
            if (kind !== EntryKind.Chapter) return topLevelOnly(kind);
            const part = this.locate({
                kind: EntryKind.Part,
                number: placement.part,
            });
            if ('error' in part) return part;
            const chapters = this.partChapters(part.node);
            return chapters === null
                ? noChapterList(placement.part)
                : { anchor: null, isAfter: true, sequence: chapters };
        }
        const target = this.locate(placement.target);
        if ('error' in target) return target;
        const contents = this.sequenceAt(['contents']);
        if (kind !== EntryKind.Chapter && target.sequence !== contents) {
            return topLevelOnly(kind);
        }
        return {
            anchor: target.node,
            isAfter: placement.position === PlacementPosition.After,
            sequence: target.sequence,
        };
    }

    locate(ref: EntryRef): EditRefusal | Located {
        const contents = this.sequenceAt(['contents']);
        if (contents === null) return noContents();
        for (const [index, entry] of this.manifest.entries.entries()) {
            if (entry.kind === ref.kind && entry.number === ref.number) {
                return { node: contents.items[index], sequence: contents };
            }
            if (
                entry.kind !== EntryKind.Part ||
                ref.kind !== EntryKind.Chapter
            ) {
                continue;
            }
            const position = entry.chapters.findIndex(
                (chapter) => chapter.number === ref.number,
            );
            const chapters = this.partChapters(contents.items[index]);
            if (position !== -1 && chapters !== null) {
                return { node: chapters.items[position], sequence: chapters };
            }
        }
        return entryGone(ref);
    }

    partChapters(node: unknown): null | YAMLSeq {
        if (!isMap(node)) return null;
        const chapters: unknown = node.get('chapters', true);
        return isSeq(chapters) ? chapters : null;
    }
}

export function attachFile(
    text: string,
    ref: EntryRef,
    file: string,
): EditResult {
    return edit(text, (book) => {
        const found = book.locate(ref);
        if ('error' in found) return found;
        const { node, sequence } = found;
        const written = writtenFile(node);
        if (written !== null) return alreadyWritten(ref, written);
        if (ref.kind === EntryKind.Note && isMap(node)) {
            node.delete('planned');
            node.set('file', file);
            return null;
        }
        if (ref.kind !== EntryKind.Chapter) return notWritten();
        sequence.items[sequence.items.indexOf(node)] =
            book.document.createNode(file);
        return null;
    });
}

export function insertEntry(
    text: string,
    entry: ListedEntry,
    placement: Placement,
): EditResult {
    return edit(text, (book) => {
        const destination = book.destination(entry.kind, placement);
        if ('error' in destination) return destination;
        insertAt(destination, nodeOf(book.document, entry));
        return null;
    });
}

export function moveEntry(
    text: string,
    ref: EntryRef,
    placement: Placement,
): EditResult {
    return edit(text, (book) => {
        const source = book.locate(ref);
        if ('error' in source) return source;
        const destination = book.destination(ref.kind, placement);
        if ('error' in destination) return destination;
        if (destination.anchor === source.node) return nextToItself();
        source.sequence.items.splice(
            source.sequence.items.indexOf(source.node),
            1,
        );
        insertAt(destination, source.node);
        return null;
    });
}

export function newManifest(title: string, firstFile: string): string {
    const document = new Document();
    document.contents = orderedMap(document, [
        ['title', title],
        ['firstChapter', FIRST_CHAPTER],
        ['contents', [firstFile]],
    ]);
    return document.toString(STRINGIFY_OPTIONS);
}

export function removeEntry(text: string, ref: EntryRef): EditResult {
    return edit(text, (book) => {
        const found = book.locate(ref);
        if ('error' in found) return found;
        found.sequence.items.splice(
            found.sequence.items.indexOf(found.node),
            1,
        );
        return null;
    });
}

export function renameEntry(
    text: string,
    ref: EntryRef,
    names: {
        readonly label?: string | undefined;
        readonly title?: string | undefined;
    },
): EditResult {
    return edit(text, (book) => {
        const found = book.locate(ref);
        if ('error' in found) return found;
        const { node } = found;
        const written = writtenFile(node);
        if (written !== null && names.title !== undefined) {
            return writtenInFile(ref, written);
        }
        if (!isMap(node)) return cannotRename(ref);
        if (ref.kind === EntryKind.Note && names.label !== undefined) {
            node.set('note', names.label);
        }
        if (names.title !== undefined) {
            node.set(
                ref.kind === EntryKind.Part ? 'part' : 'planned',
                names.title,
            );
        }
        return null;
    });
}

function edit(text: string, change: Change): EditResult {
    const { issues, manifest } = parseManifest(text, MANIFEST_FILE);
    if (manifest === null) return { ...manifestInvalid(issues), ok: false };
    const document = parseDocument(text);
    const problem = change(new EditableBook(document, manifest));
    if (problem !== null) return { ...problem, ok: false };
    const result = document.toString(STRINGIFY_OPTIONS);
    const check = parseManifest(result, MANIFEST_FILE);
    return check.manifest === null
        ? { ...manifestWouldBreak(check.issues), ok: false }
        : { ok: true, text: result };
}

function insertAt(destination: Destination, node: unknown): void {
    const { anchor, isAfter, sequence } = destination;
    const index =
        anchor === null
            ? sequence.items.length
            : sequence.items.indexOf(anchor) + (isAfter ? 1 : 0);
    sequence.items.splice(index, 0, node);
}

function nodeOf(document: Document, entry: ListedEntry): unknown {
    switch (entry.kind) {
        case EntryKind.Chapter: {
            return document.createNode(entry.file ?? { planned: entry.title });
        }
        case EntryKind.Note: {
            return orderedMap(document, [
                ['note', entry.label],
                entry.file === undefined
                    ? ['planned', entry.title]
                    : ['file', entry.file],
            ]);
        }
        case EntryKind.Part: {
            return orderedMap(document, [
                ['part', entry.title],
                ['chapters', []],
            ]);
        }
    }
}

function orderedMap(
    document: Document,
    pairs: readonly (readonly [string, unknown])[],
): YAMLMap {
    const map = new YAMLMap();
    for (const [key, value] of pairs) map.set(key, document.createNode(value));
    return map;
}

function writtenFile(node: unknown): null | string {
    if (isScalar(node) && typeof node.value === 'string') return node.value;
    if (!isMap(node)) return null;
    const file: unknown = node.get('file');
    return typeof file === 'string' ? file : null;
}
