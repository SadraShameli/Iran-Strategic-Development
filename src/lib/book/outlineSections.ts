import type { SnapshotSection } from '~/lib/book/snapshot';

export interface SectionGroup {
    readonly children: readonly SnapshotSection[];
    readonly section: SnapshotSection;
}

export function sectionGroups(
    sections: readonly SnapshotSection[],
): SectionGroup[] {
    const top = topLevel(sections);
    const groups: { children: SnapshotSection[]; section: SnapshotSection }[] =
        [];
    for (const section of sections) {
        if (section.level > top + 1) continue;
        const last = groups.at(-1);
        if (last && section.level > top) last.children.push(section);
        else groups.push({ children: [], section });
    }
    return groups;
}

export function shownSection(
    sections: readonly SnapshotSection[],
    active: null | string,
    open: ReadonlySet<string>,
): null | string {
    const index = sections.findIndex(({ id }) => id === active);
    if (index === -1) return null;
    const group = sectionGroups(sections.slice(0, index + 1)).at(-1);
    if (!group) return null;
    return open.has(group.section.id)
        ? (group.children.at(-1) ?? group.section).id
        : group.section.id;
}

function topLevel(sections: readonly SnapshotSection[]): number {
    return Math.min(...sections.map(({ level }) => level));
}
