import {
    type BookLeaf,
    type BookNode,
    type BookScope,
    leafEntry,
    leafKey,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import { EntryKind, type SnapshotSection } from '~/lib/book/snapshot';
import type { Translations } from '~/lib/book/translations';

export enum NavKind {
    Chapter = 'chapter',
    Note = 'note',
    Part = 'part',
    Section = 'section',
    Subsection = 'subsection',
}

export interface NavNode {
    readonly children: readonly NavNode[];
    readonly id: string;
    readonly kind: NavKind;
    readonly label: string;
    readonly labels?: Translations | undefined;
    readonly page: number;
    readonly planned: boolean;
    readonly scope: BookScope | null;
    readonly title: string;
    readonly titles?: Translations | undefined;
    readonly top: null | number;
}

export interface SectionSteps {
    readonly next: null | SectionTarget;
    readonly previous: null | SectionTarget;
}

export interface SectionTarget {
    readonly page: number;
    readonly top?: number;
}

export function navTree(structure: readonly BookNode[]): NavNode[] {
    return structure.map((node) =>
        node.kind === EntryKind.Part
            ? {
                  children: node.children.map(leafNode),
                  id: `part-${String(node.part.number)}`,
                  kind: NavKind.Part,
                  label: node.part.label,
                  labels: node.part.labels,
                  page: node.part.page,
                  planned: false,
                  scope: null,
                  title: node.part.title,
                  titles: node.part.titles,
                  top: null,
              }
            : leafNode(node),
    );
}

export function sectionSteps(
    targets: readonly SectionTarget[],
    page: number,
): SectionSteps {
    return {
        next: targets.find((target) => target.page > page) ?? null,
        previous: targets.findLast((target) => target.page < page) ?? null,
    };
}

export function sectionTargets(tree: readonly NavNode[]): SectionTarget[] {
    const targets = tree.flatMap((node): SectionTarget[] => {
        if (node.kind === NavKind.Part) return sectionTargets(node.children);
        if (node.planned) return [];
        return [
            { page: node.page },
            ...node.children.map((section) => ({
                page: section.page,
                ...(section.top !== null && { top: section.top }),
            })),
        ];
    });
    return targets.toSorted(
        (a, b) => a.page - b.page || (a.top ?? -1) - (b.top ?? -1),
    );
}

function leafNode(leaf: BookLeaf): NavNode {
    const entry = leafEntry(leaf);
    const key = leafKey(leaf);
    return {
        children: sectionNodes(key, entry.sections),
        id: key,
        kind: leaf.kind === EntryKind.Note ? NavKind.Note : NavKind.Chapter,
        label: entry.label,
        labels: entry.labels,
        page: entry.pages.start,
        planned: entry.planned,
        scope: leafScope(leaf),
        title: entry.title,
        titles: entry.titles,
        top: null,
    };
}

function sectionNode(
    key: string,
    section: SnapshotSection,
    kind: NavKind,
    children: readonly NavNode[],
): NavNode {
    return {
        children,
        id: `${key}/${section.id}`,
        kind,
        label: '',
        page: section.page,
        planned: false,
        scope: null,
        title: section.title,
        top: section.top,
    };
}

function sectionNodes(
    key: string,
    sections: readonly SnapshotSection[],
): NavNode[] {
    if (sections.length === 0) return [];
    const top = Math.min(...sections.map((section) => section.level));
    const groups: { children: NavNode[]; node: SnapshotSection }[] = [];
    for (const section of sections) {
        const last = groups.at(-1);
        if (last && section.level > top) {
            last.children.push(
                sectionNode(key, section, NavKind.Subsection, []),
            );
        } else {
            groups.push({ children: [], node: section });
        }
    }
    return groups.map(({ children, node }) =>
        sectionNode(key, node, NavKind.Section, children),
    );
}
