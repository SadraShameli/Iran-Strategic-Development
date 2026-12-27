import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { searchedNames } from '~/lib/book/labels';
import { NavKind, type NavNode } from '~/lib/book/outlineTree';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';
import {
    matchRanges,
    type SnippetSegment,
    snippetSegments,
} from '~/lib/book/search/snippets';

export enum PickerMove {
    Back = 'back',
    Down = 'down',
    Forward = 'forward',
    Up = 'up',
}

export enum PickerPane {
    Chapters = 'chapters',
    Sections = 'sections',
}

export interface BrowseState {
    readonly entryId: null | string;
    readonly open: ReadonlySet<string>;
    readonly pane: PickerPane;
    readonly rowId: null | string;
}

export interface BrowseView {
    readonly entry: NavNode | null;
    readonly open: ReadonlySet<string>;
    readonly pane: PickerPane;
    readonly row: NavNode | null;
    readonly rows: readonly PickerRow[];
}

export interface PickerGroup {
    readonly entries: readonly NavNode[];
    readonly part: NavNode | null;
}

export interface PickerHit {
    readonly node: NavNode;
    readonly path: readonly NavNode[];
    readonly title: readonly SnippetSegment[];
}

export interface PickerPlace {
    readonly entry: NavNode | null;
    readonly section: NavNode | null;
}

export interface PickerRow {
    readonly depth: number;
    readonly node: NavNode;
    readonly parent: NavNode | null;
}

interface Matcher {
    readonly number: null | number;
    readonly pattern: null | RegExp;
}

const HIT_LIMIT = 80;

export function browseStep(
    view: BrowseView,
    entries: readonly NavNode[],
    move: PickerMove,
): null | Partial<BrowseState> {
    switch (move) {
        case PickerMove.Back: {
            return stepBack(view);
        }
        case PickerMove.Down:
        case PickerMove.Up: {
            const { entry, pane, row, rows } = view;
            return pane === PickerPane.Chapters
                ? {
                      entryId: idAfter(entries, entry, move),
                      rowId: null,
                  }
                : {
                      rowId: idAfter(
                          rows.map(({ node }) => node),
                          row,
                          move,
                      ),
                  };
        }
        case PickerMove.Forward: {
            return stepForward(view);
        }
    }
}

export function pickerEntries(tree: readonly NavNode[]): NavNode[] {
    return tree.flatMap((node) =>
        node.kind === NavKind.Part ? node.children : [node],
    );
}

export function pickerGroups(tree: readonly NavNode[]): PickerGroup[] {
    const groups: { entries: NavNode[]; part: NavNode | null }[] = [];
    for (const node of tree) {
        const last = groups.at(-1);
        if (node.kind === NavKind.Part) {
            groups.push({ entries: [...node.children], part: node });
        } else if (last?.part === null) {
            last.entries.push(node);
        } else {
            groups.push({ entries: [node], part: null });
        }
    }
    return groups;
}

export function placeOf(
    tree: readonly NavNode[],
    page: null | number,
): PickerPlace {
    if (page === null) return { entry: null, section: null };
    const entry =
        pickerEntries(tree).findLast((candidate) => candidate.page <= page) ??
        null;
    const section =
        sectionRows(entry).findLast((row) => row.node.page <= page)?.node ??
        null;
    return { entry, section };
}

export function searchOutline(
    tree: readonly NavNode[],
    query: string,
): PickerHit[] {
    const trimmed = query.trim();
    if (trimmed === '') return [];
    const matcher: Matcher = {
        number: parseWholeNumber(trimmed),
        pattern:
            PersianPattern.compile(trimmed, MatchMode.Substring)?.toRegExp() ??
            null,
    };
    const hits: PickerHit[] = [];
    for (const group of pickerGroups(tree)) {
        for (const entry of group.entries) {
            const route = group.part ? [group.part] : [];
            if (isMatch(matcher, entry)) {
                hits.push(hitOf(matcher, entry, route));
            }
            for (const section of entry.children) {
                if (isMatch(matcher, section)) {
                    hits.push(hitOf(matcher, section, [entry]));
                }
                for (const subsection of section.children) {
                    if (isMatch(matcher, subsection)) {
                        hits.push(hitOf(matcher, subsection, [entry, section]));
                    }
                }
            }
        }
    }
    return hits.slice(0, HIT_LIMIT);
}

export function searchStep(
    hits: readonly PickerHit[],
    hit: NavNode | null,
    move: PickerMove,
): null | { readonly hitId: null | string } {
    if (move !== PickerMove.Down && move !== PickerMove.Up) return null;
    return {
        hitId: idAfter(
            hits.map(({ node }) => node),
            hit,
            move,
        ),
    };
}

export function sectionRows(entry: NavNode | null): PickerRow[] {
    return (entry?.children ?? []).flatMap((section) => [
        { depth: 0, node: section, parent: null },
        ...section.children.map((node) => ({
            depth: 1,
            node,
            parent: section,
        })),
    ]);
}

export function stepNode(
    nodes: readonly NavNode[],
    id: null | string,
    delta: number,
): NavNode | null {
    if (nodes.length === 0) return null;
    const index = nodes.findIndex((node) => node.id === id);
    if (index === -1) return (delta < 0 ? nodes.at(-1) : nodes[0]) ?? null;
    const next = Math.min(Math.max(index + delta, 0), nodes.length - 1);
    return nodes[next] ?? null;
}

export function visibleRows(
    rows: readonly PickerRow[],
    open: ReadonlySet<string>,
): PickerRow[] {
    return rows.filter(({ parent }) => parent === null || open.has(parent.id));
}

export function withRow(
    open: ReadonlySet<string>,
    id: string,
    isOpen: boolean,
): ReadonlySet<string> {
    const next = new Set(open);
    if (isOpen) next.add(id);
    else next.delete(id);
    return next;
}

function hitOf(
    matcher: Matcher,
    node: NavNode,
    path: readonly NavNode[],
): PickerHit {
    const ranges = matcher.pattern
        ? matchRanges(matcher.pattern, node.title)
        : [];
    return {
        node,
        path,
        title:
            ranges.length === 0
                ? [{ match: false, text: node.title }]
                : snippetSegments(node.title, ranges, {
                      contextBefore: node.title.length,
                      length: node.title.length,
                  }),
    };
}

function idAfter(
    nodes: readonly NavNode[],
    current: NavNode | null,
    move: PickerMove.Down | PickerMove.Up,
): null | string {
    const delta = move === PickerMove.Down ? 1 : -1;
    return stepNode(nodes, current?.id ?? null, delta)?.id ?? null;
}

function isMatch({ number, pattern }: Matcher, node: NavNode): boolean {
    const isNumbered =
        number !== null &&
        node.kind === NavKind.Chapter &&
        node.scope?.number === number;
    return (
        isNumbered ||
        (pattern !== null &&
            searchedNames(node).some(
                (text) => matchRanges(pattern, text).length > 0,
            ))
    );
}

function stepBack({ open, pane, row, rows }: BrowseView): Partial<BrowseState> {
    if (row && pane === PickerPane.Sections) {
        if (open.has(row.id)) return { open: withRow(open, row.id, false) };
        const parent = rows.find(({ node }) => node.id === row.id)?.parent;
        if (parent) return { rowId: parent.id };
    }
    return { pane: PickerPane.Chapters };
}

function stepForward({
    open,
    pane,
    row,
    rows,
}: BrowseView): null | Partial<BrowseState> {
    const [first] = rows;
    if (first === undefined) return null;
    const isClosed =
        row !== null && row.children.length > 0 && !open.has(row.id);
    return isClosed && pane === PickerPane.Sections
        ? { open: withRow(open, row.id, true) }
        : { pane: PickerPane.Sections, rowId: row?.id ?? first.node.id };
}
