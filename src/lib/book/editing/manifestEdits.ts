import {
    Document,
    isMap,
    isScalar,
    isSeq,
    type Node,
    parseDocument,
    type Scalar,
    visit,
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
import {
    type BookManifest,
    type ManifestEntry,
    parseManifest,
} from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';
import {
    givenTranslations,
    isSameTranslations,
    TRANSLATED_LOCALES,
    type Translations,
} from '~/lib/book/translations';

export type EditResult =
    | (EditRefusal & { readonly ok: false })
    | { readonly ok: true; readonly text: string };

export interface EntryNames {
    readonly label?: string | undefined;
    readonly labels?: Translations | undefined;
    readonly title?: string | undefined;
    readonly titles?: Translations | undefined;
}

export type FillResult =
    | (EditRefusal & { readonly ok: false })
    | {
          readonly filled: readonly string[];
          readonly kept: readonly string[];
          readonly missing: readonly string[];
          readonly ok: true;
          readonly text: string;
          readonly unused: readonly string[];
      };

export type ListedEntry =
    | {
          readonly file?: string;
          readonly kind: EntryKind.Chapter;
          readonly title: string;
          readonly titles?: Translations | undefined;
      }
    | {
          readonly file?: string;
          readonly kind: EntryKind.Note;
          readonly label: string;
          readonly labels?: Translations | undefined;
          readonly title: string;
          readonly titles?: Translations | undefined;
      }
    | {
          readonly kind: EntryKind.Part;
          readonly title: string;
          readonly titles?: Translations | undefined;
      };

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

interface OwnName {
    readonly field: TranslatedField;
    readonly node: unknown;
    readonly open: () => unknown;
    readonly own: string;
}

type TranslatedField = 'label' | 'subtitle' | 'title' | 'volume';

const TRANSLATIONS: Readonly<Record<TranslatedField, string>> = {
    label: 'labels',
    subtitle: 'subtitles',
    title: 'titles',
    volume: 'volumes',
};
const TRANSLATION_KEYS: ReadonlySet<unknown> = new Set(
    Object.values(TRANSLATIONS),
);
const NAME_KEYS: Readonly<Record<TranslatedField, ReadonlySet<unknown>>> = {
    label: new Set(['note']),
    subtitle: new Set(['subtitle']),
    title: new Set(['file', 'part', 'planned', 'title']),
    volume: new Set(['volume']),
};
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

    names(ownTitles: ReadonlyMap<string, string>): EditRefusal | OwnName[] {
        const { contents: node } = this.document;
        const { entries, subtitle, title, volume } = this.manifest;
        const open = () => node;
        const names: OwnName[] = [
            { field: 'title', node, open, own: title },
            { field: 'subtitle', node, open, own: subtitle ?? '' },
            { field: 'volume', node, open, own: volume ?? '' },
        ];
        for (const entry of entries.flatMap(withChapters)) {
            const found = this.locate(entry);
            if ('error' in found) return found;
            const place = {
                node: found.node,
                open: () => this.open(found),
            };
            names.push({
                ...place,
                field: 'title',
                own:
                    ('file' in entry
                        ? ownTitles.get(entry.file)
                        : entry.title) ?? '',
            });
            if (entry.kind === EntryKind.Note) {
                names.push({ ...place, field: 'label', own: entry.label });
            }
        }
        return names;
    }

    open({ node, sequence }: Located): unknown {
        if (!isScalar(node)) return node;
        const map = orderedMap(this.document, [['file', node.value]]);
        moveNotes(node, map);
        sequence.items[sequence.items.indexOf(node)] = map;
        return map;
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
        if (!isMap(node) || ref.kind === EntryKind.Part) return notWritten();
        const planned = node.items.findIndex(
            ({ key }) => nameOf(key) === 'planned',
        );
        node.items[planned] = book.document.createPair('file', file);
        shorten(sequence, node);
        return null;
    });
}

export function fillTranslations(
    text: string,
    ownTitles: ReadonlyMap<string, string>,
    known: ReadonlyMap<string, Translations>,
): FillResult {
    const filled = new Set<string>();
    const matched = new Set<string>();
    const missing = new Set<string>();
    const result = edit(text, (book) => {
        const names = book.names(ownTitles);
        if ('error' in names) return names;
        for (const { field, node, open, own } of names) {
            if (own === '') continue;
            const given = translationsIn(node, field);
            const next = { ...known.get(own), ...given };
            if (known.has(own)) matched.add(own);
            if (!isSameTranslations(given, next)) {
                translate(book.document, open(), field, next);
                filled.add(own);
            }
            if (
                TRANSLATED_LOCALES.some((locale) => next[locale] === undefined)
            ) {
                missing.add(own);
            }
        }
        return null;
    });
    if (!result.ok) return result;
    return {
        filled: [...filled],
        kept: [...matched.difference(filled)],
        missing: [...missing],
        ok: true,
        text: filled.size === 0 ? text : result.text,
        unused: [...new Set(known.keys()).difference(matched)],
    };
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

export function newManifest(
    {
        title,
        titles,
    }: Readonly<{ title: string; titles?: Translations | undefined }>,
    firstFile: string,
    chapterTitles?: Translations,
): string {
    const document = new Document();
    document.contents = orderedMap(document, [
        ['title', title],
        ['titles', givenTranslations(titles)],
        ['firstChapter', FIRST_CHAPTER],
        ['contents', [writtenChapter(firstFile, chapterTitles)]],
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
    names: EntryNames,
): EditResult {
    return edit(text, (book) => {
        const found = book.locate(ref);
        if ('error' in found) return found;
        const written = writtenFile(found.node);
        if (written !== null && names.title !== undefined) {
            return writtenInFile(ref, written);
        }
        const node = names.titles === undefined ? found.node : book.open(found);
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
        if (names.titles !== undefined) {
            translate(book.document, node, 'title', names.titles);
        }
        if (names.labels !== undefined) {
            translate(book.document, node, 'label', names.labels);
        }
        shorten(found.sequence, node);
        return null;
    });
}

export function withoutTranslations(text: string): string {
    const document = parseDocument(text);
    const changed: unknown[] = [];
    visit(document, {
        Pair: (_, { key }) => {
            if (!TRANSLATION_KEYS.has(nameOf(key))) return undefined;
            changed.push(key);
            return visit.REMOVE;
        },
    });
    visit(document, {
        Map: (_, map) => {
            const file = onlyFileOf(map);
            if (file === null) return undefined;
            changed.push(file);
            return file;
        },
    });
    return changed.length === 0 ? text : document.toString(STRINGIFY_OPTIONS);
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

function moveNotes(from: Node, to: Node): void {
    to.comment = from.comment ?? null;
    to.commentBefore = from.commentBefore ?? null;
    to.spaceBefore = from.spaceBefore ?? false;
}

function nameOf(key: unknown): unknown {
    return isScalar(key) ? key.value : key;
}

function nodeOf(document: Document, entry: ListedEntry): unknown {
    const titles = givenTranslations(entry.titles);
    switch (entry.kind) {
        case EntryKind.Chapter: {
            return entry.file === undefined
                ? orderedMap(document, [
                      ['planned', entry.title],
                      ['titles', titles],
                  ])
                : document.createNode(writtenChapter(entry.file, titles));
        }
        case EntryKind.Note: {
            return orderedMap(document, [
                ['note', entry.label],
                ['labels', givenTranslations(entry.labels)],
                entry.file === undefined
                    ? ['planned', entry.title]
                    : ['file', entry.file],
                ['titles', titles],
            ]);
        }
        case EntryKind.Part: {
            return orderedMap(document, [
                ['part', entry.title],
                ['titles', titles],
                ['chapters', []],
            ]);
        }
    }
}

function onlyFileOf(node: unknown): null | Scalar {
    if (!isMap(node) || node.items.length !== 1) return null;
    const file: unknown = node.get('file', true);
    return isScalar(file) ? file : null;
}

function orderedMap(
    document: Document,
    pairs: readonly (readonly [string, unknown])[],
): YAMLMap {
    const map = new YAMLMap();
    for (const [key, value] of pairs) {
        if (value !== undefined) map.set(key, document.createNode(value));
    }
    return map;
}

function shorten(sequence: YAMLSeq, node: YAMLMap): void {
    const file = onlyFileOf(node);
    if (file === null) return;
    moveNotes(node, file);
    sequence.items[sequence.items.indexOf(node)] = file;
}

function translate(
    document: Document,
    map: unknown,
    field: TranslatedField,
    translations: Translations,
): void {
    if (!isMap(map)) return;
    const key = TRANSLATIONS[field];
    map.delete(key);
    const given = givenTranslations(translations);
    if (given === undefined) return;
    const own = map.items.findIndex((pair) =>
        NAME_KEYS[field].has(nameOf(pair.key)),
    );
    map.items.splice(own + 1, 0, document.createPair(key, given));
}

function translationsIn(node: unknown, field: TranslatedField): Translations {
    const translations: unknown = isMap(node)
        ? node.get(TRANSLATIONS[field])
        : null;
    return Object.fromEntries(
        TRANSLATED_LOCALES.flatMap((locale) => {
            const text = isMap(translations) ? translations.get(locale) : null;
            return typeof text === 'string' ? [[locale, text]] : [];
        }),
    );
}

function withChapters(entry: ManifestEntry): ManifestEntry[] {
    return entry.kind === EntryKind.Part ? [entry, ...entry.chapters] : [entry];
}

function writtenChapter(
    file: string,
    titles: Translations | undefined,
): unknown {
    const given = givenTranslations(titles);
    return given === undefined ? file : { file, titles: given };
}

function writtenFile(node: unknown): null | string {
    if (isScalar(node) && typeof node.value === 'string') return node.value;
    if (!isMap(node)) return null;
    const file: unknown = node.get('file');
    return typeof file === 'string' ? file : null;
}
