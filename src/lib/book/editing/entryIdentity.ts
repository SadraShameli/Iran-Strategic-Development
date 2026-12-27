import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import { EntryKind } from '~/lib/book/snapshot';
import { ownLabel, ownTitle } from '~/lib/book/translations';

export function fileIdentity(file: string): string {
    return `file:${file}`;
}

export function identityKeys(
    nodes: readonly BookNode[],
): Map<BookNode, string> {
    const keys = new Map<BookNode, string>();
    const seen = new Map<string, number>();
    const add = (node: BookNode) => {
        const identity = identityOf(node);
        const count = (seen.get(identity) ?? 0) + 1;
        seen.set(identity, count);
        keys.set(node, count === 1 ? identity : `${identity}#${String(count)}`);
    };
    for (const node of nodes) {
        add(node);
        if (node.kind === EntryKind.Part) {
            for (const leaf of node.children) add(leaf);
        }
    }
    return keys;
}

export function identityOf(node: BookNode): string {
    if (node.kind === EntryKind.Part) return partIdentity(ownTitle(node.part));
    const entry = leafEntry(node);
    return entry.planned || entry.file === undefined
        ? plannedIdentity(node.kind, ownTitle(entry) || ownLabel(entry))
        : fileIdentity(entry.file);
}

export function partIdentity(title: string): string {
    return `part:${title}`;
}

export function plannedIdentity(
    kind: EntryKind.Chapter | EntryKind.Note,
    title: string,
): string {
    return `${kind}:planned:${title}`;
}
