import {
    type BookLeaf,
    type BookNode,
    type BookPartNode,
} from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';

export function pageInBookOrder(
    structure: readonly BookNode[],
    onPage: ReadonlySet<BookLeaf>,
    hasEmptyParts: boolean,
): (BookLeaf | BookPartNode)[] {
    const shown: (BookLeaf | BookPartNode)[] = [];
    let waiting: BookPartNode[] = [];
    let isAfterPage = false;
    for (const node of structure) {
        const leaves = node.kind === EntryKind.Part ? node.children : [node];
        if (node.kind === EntryKind.Part && leaves.length === 0) {
            if (hasEmptyParts) waiting.push(node);
            continue;
        }
        const visible = leaves.filter((leaf) => onPage.has(leaf));
        const [first] = leaves;
        if (first !== undefined && onPage.has(first)) shown.push(...waiting);
        waiting = [];
        if (node.kind === EntryKind.Part && visible.length > 0) {
            shown.push(node);
        }
        shown.push(...visible);
        const last = leaves.at(-1);
        isAfterPage = last !== undefined && onPage.has(last);
    }
    return isAfterPage ? [...shown, ...waiting] : shown;
}
