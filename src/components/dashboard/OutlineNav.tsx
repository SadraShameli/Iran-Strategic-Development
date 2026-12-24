'use client';

import { cn } from 'cn';
import {
    ChevronRightIcon,
    ChevronsDownUpIcon,
    ChevronsUpDownIcon,
    EllipsisIcon,
    NotebookTextIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { BookLink } from '~/components/book/BookLink';
import { bookHref, scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { useEditing } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuAction,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '~/components/ui/sidebar';
import {
    type BookLeaf,
    type BookNode,
    type BookPartNode,
    bookStructure,
    leafEntry,
    leafKey,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import { identityKeys } from '~/lib/book/editing/entryIdentity';
import { Outline } from '~/lib/book/outline';
import {
    type BookSnapshot,
    EntryKind,
    type SnapshotSection,
} from '~/lib/book/snapshot';
import { useFormat } from '~/lib/i18n/useFormat';

export interface OutlineNavProps {
    readonly activePage: null | number;
    readonly snapshot: Pick<
        BookSnapshot,
        'book' | 'chapters' | 'entries' | 'notes' | 'parts'
    >;
}

interface Activity {
    readonly key: null | string;
    readonly part: null | number;
    readonly section: null | string;
}

interface LeafItemProps {
    readonly activeSection: null | string;
    readonly isActive: boolean;
    readonly isEditing: boolean;
    readonly isExpanded: boolean;
    readonly isNested: boolean;
    readonly leaf: BookLeaf;
    readonly onToggleLeaf: (leaf: string, isOpen: boolean) => void;
    readonly onToggleSection: (section: string, isOpen: boolean) => void;
    readonly openSections: ReadonlySet<string>;
    readonly structure: readonly BookNode[];
}

interface PartItemProps {
    readonly activeKey: null | string;
    readonly activeSection: null | string;
    readonly identity: string;
    readonly isEditing: boolean;
    readonly isOpen: boolean;
    readonly keys: ReadonlyMap<BookNode, string>;
    readonly node: BookPartNode;
    readonly onToggle: (part: string, isOpen: boolean) => void;
    readonly onToggleLeaf: (leaf: string, isOpen: boolean) => void;
    readonly onToggleSection: (section: string, isOpen: boolean) => void;
    readonly openLeaves: ReadonlySet<string>;
    readonly openSections: ReadonlySet<string>;
    readonly structure: readonly BookNode[];
}

interface SectionGroup {
    readonly children: readonly SnapshotSection[];
    readonly section: SnapshotSection;
}

const NO_ACTIVITY: Activity = { key: null, part: null, section: null };
const LAZY_ITEM =
    '[contain-intrinsic-block-size:auto_2.25rem] [content-visibility:auto]';

export function OutlineNav({ activePage, snapshot }: OutlineNavProps) {
    const t = useTranslations('dashboard.outline');
    const { isEnabled: isEditing } = useEditing();
    const structure = useMemo(() => bookStructure(snapshot), [snapshot]);
    const outline = useMemo(() => Outline.fromSnapshot(snapshot), [snapshot]);
    const activity = useMemo(
        () => activityAt(outline, activePage),
        [outline, activePage],
    );
    const keys = useMemo(() => identityKeys(structure), [structure]);
    const activePart = partKeyOf(structure, keys, activity.part);
    const [openParts, setOpenParts] = useState<ReadonlySet<string>>(() =>
        initiallyOpen(structure, keys, activePart),
    );

    const [openLeaves, setOpenLeaves] = useState<ReadonlySet<string>>(
        () => new Set(activity.key === null ? [] : [activity.key]),
    );

    useEffect(() => {
        if (activePart === null) return;
        setOpenParts((open) =>
            open.has(activePart) ? open : new Set([...open, activePart]),
        );
    }, [activePart]);

    const [openSections, setOpenSections] = useState<ReadonlySet<string>>(
        new Set(),
    );

    useEffect(() => {
        const { key } = activity;
        if (key === null) return;
        setOpenLeaves((open) =>
            open.has(key) ? open : new Set([...open, key]),
        );
    }, [activity]);

    const onToggle = useCallback((part: string, isOpen: boolean) => {
        setOpenParts((open) => {
            const next = new Set(open);
            if (isOpen) next.add(part);
            else next.delete(part);
            return next;
        });
    }, []);

    const onToggleLeaf = useCallback((leaf: string, isOpen: boolean) => {
        setOpenLeaves((open) => {
            const next = new Set(open);
            if (isOpen) next.add(leaf);
            else next.delete(leaf);
            return next;
        });
    }, []);

    const onToggleSection = useCallback((section: string, isOpen: boolean) => {
        setOpenSections((open) => {
            const next = new Set(open);
            if (isOpen) next.add(section);
            else next.delete(section);
            return next;
        });
    }, []);

    const expandAll = useCallback(() => {
        setOpenParts(new Set(partIdentities(structure, keys)));
        setOpenLeaves(new Set(leavesWithSections(structure)));
        setOpenSections(new Set(parentSectionIds(structure)));
    }, [structure, keys]);

    const collapseAll = useCallback(() => {
        setOpenParts(new Set());
        setOpenLeaves(new Set());
        setOpenSections(new Set());
    }, []);

    return (
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel className="gap-1.5 pe-16">
                <span className="shrink-0">{t('title')}</span>
                <Persian className="truncate font-normal text-muted-foreground">
                    {snapshot.book.title}
                </Persian>
            </SidebarGroupLabel>
            <div className="absolute inset-e-2 top-3 flex gap-0.5">
                <Button
                    aria-label={t('expandAll')}
                    onClick={expandAll}
                    size="icon-xs"
                    title={t('expandAll')}
                    variant="ghost"
                >
                    <ChevronsUpDownIcon />
                </Button>
                <Button
                    aria-label={t('collapseAll')}
                    onClick={collapseAll}
                    size="icon-xs"
                    title={t('collapseAll')}
                    variant="ghost"
                >
                    <ChevronsDownUpIcon />
                </Button>
            </div>
            <SidebarGroupContent>
                <SidebarMenu dir="rtl">
                    {structure.map((node) =>
                        node.kind === EntryKind.Part ? (
                            <PartItem
                                activeKey={activity.key}
                                activeSection={activity.section}
                                identity={keys.get(node) ?? ''}
                                isEditing={isEditing}
                                isOpen={openParts.has(keys.get(node) ?? '')}
                                key={keys.get(node)}
                                keys={keys}
                                node={node}
                                onToggle={onToggle}
                                onToggleLeaf={onToggleLeaf}
                                onToggleSection={onToggleSection}
                                openLeaves={openLeaves}
                                openSections={openSections}
                                structure={structure}
                            />
                        ) : (
                            <LeafItem
                                activeSection={
                                    activity.key === leafKey(node)
                                        ? activity.section
                                        : null
                                }
                                isActive={activity.key === leafKey(node)}
                                isEditing={isEditing}
                                isExpanded={openLeaves.has(leafKey(node))}
                                isNested={false}
                                key={keys.get(node)}
                                leaf={node}
                                onToggleLeaf={onToggleLeaf}
                                onToggleSection={onToggleSection}
                                openSections={openSections}
                                structure={structure}
                            />
                        ),
                    )}
                </SidebarMenu>
            </SidebarGroupContent>
        </SidebarGroup>
    );
}

const PartItem = memo(function PartItem({
    activeKey,
    activeSection,
    identity,
    isEditing,
    isOpen,
    keys,
    node,
    onToggle,
    onToggleLeaf,
    onToggleSection,
    openLeaves,
    openSections,
    structure,
}: PartItemProps) {
    const t = useTranslations('dashboard.outline');
    const { children, part } = node;
    return (
        <Collapsible
            asChild
            onOpenChange={(open) => {
                onToggle(identity, open);
            }}
            open={isOpen}
        >
            <SidebarMenuItem
                className="group/collapsible"
                data-outline="part"
                data-outline-key={`part-${String(part.number)}`}
                data-outline-level="top"
            >
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                        className={cn(
                            'h-auto py-1.5',
                            isEditing
                                ? 'ps-8 group-has-data-[sidebar=menu-action]/menu-item:pe-2'
                                : 'group-has-data-[sidebar=menu-action]/menu-item:pe-2',
                        )}
                    >
                        <Persian className="min-w-0 flex-1 truncate text-start text-xs font-medium text-muted-foreground">
                            {part.label}: {part.title}
                        </Persian>
                        <ChevronRightIcon className="transition-transform group-data-[state=closed]/collapsible:rotate-180 group-data-[state=open]/collapsible:rotate-90" />
                    </SidebarMenuButton>
                </CollapsibleTrigger>
                {isEditing ? (
                    <EntryActions node={node} structure={structure}>
                        <SidebarMenuAction
                            aria-label={t('moreActions', { title: part.label })}
                            className="inset-s-1 inset-e-auto"
                            showOnHover
                        >
                            <EllipsisIcon />
                        </SidebarMenuAction>
                    </EntryActions>
                ) : null}
                <CollapsibleContent>
                    <SidebarMenuSub className="me-0 pe-0">
                        {children.map((leaf) => (
                            <LeafItem
                                activeSection={
                                    activeKey === leafKey(leaf)
                                        ? activeSection
                                        : null
                                }
                                isActive={activeKey === leafKey(leaf)}
                                isEditing={isEditing}
                                isExpanded={openLeaves.has(leafKey(leaf))}
                                isNested
                                key={keys.get(leaf)}
                                leaf={leaf}
                                onToggleLeaf={onToggleLeaf}
                                onToggleSection={onToggleSection}
                                openSections={openSections}
                                structure={structure}
                            />
                        ))}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
});

const LeafItem = memo(function LeafItem({
    activeSection,
    isActive,
    isEditing,
    isExpanded,
    isNested,
    leaf,
    onToggleLeaf,
    onToggleSection,
    openSections,
    structure,
}: LeafItemProps) {
    const t = useTranslations('dashboard.outline');
    const format = useFormat();
    const entry = leafEntry(leaf);
    const key = leafKey(leaf);
    const allSections = topSections(entry.sections);
    const sections = isExpanded ? allSections : [];
    const toggle =
        allSections.length > 0 ? (
            <SidebarMenuAction
                aria-expanded={isExpanded}
                aria-label={t(
                    isExpanded ? 'collapseSections' : 'expandSections',
                    { title: entry.label },
                )}
                className={cn(isNested && 'top-1')}
                onClick={() => {
                    onToggleLeaf(key, !isExpanded);
                }}
            >
                <ChevronRightIcon
                    className={cn(
                        'transition-transform',
                        isExpanded ? 'rotate-90' : 'rotate-180',
                    )}
                />
            </SidebarMenuAction>
        ) : null;
    const link = (
        <BookLink
            destination={{ page: entry.pages.start }}
            href={scopeHref(leafScope(leaf))}
            title={entry.title ? `${entry.label}: ${entry.title}` : entry.label}
        >
            <Badge
                className="h-5 min-w-5 shrink-0 justify-center px-1 text-[0.6875rem] tabular-nums"
                variant="secondary"
            >
                {leaf.kind === EntryKind.Note ? (
                    <NotebookTextIcon aria-label={t('note')} />
                ) : (
                    format.number(entry.number)
                )}
            </Badge>
            <Persian
                className={cn(
                    'min-w-0 flex-1 truncate text-start text-[0.8125rem]/6',
                    entry.planned && 'text-muted-foreground',
                )}
            >
                {entry.title || entry.label}
            </Persian>
            {entry.planned ? (
                <Badge
                    className="h-4 shrink-0 px-1 text-[0.5625rem] font-normal text-muted-foreground"
                    variant="outline"
                >
                    {t('planned')}
                </Badge>
            ) : null}
        </BookLink>
    );
    const sectionLink = (section: SnapshotSection) => (
        <BookLink
            destination={{ page: section.page, top: section.top }}
            href={bookHref({ page: section.page })}
        >
            <Persian className="w-full truncate text-start text-xs/5">
                {section.title}
            </Persian>
        </BookLink>
    );
    const sectionList =
        sections.length > 0 ? (
            <SidebarMenuSub className="me-0 pe-0">
                {sectionGroups(sections).map(({ children, section }) => {
                    const isOpen = openSections.has(section.id);
                    return (
                        <SidebarMenuSubItem
                            data-outline="section"
                            key={section.id}
                        >
                            <SidebarMenuSubButton
                                asChild
                                className={cn(
                                    'h-auto py-1',
                                    children.length > 0 && 'pe-6',
                                )}
                                isActive={section.id === activeSection}
                            >
                                {sectionLink(section)}
                            </SidebarMenuSubButton>
                            {children.length > 0 ? (
                                <SidebarMenuAction
                                    aria-expanded={isOpen}
                                    aria-label={t(
                                        isOpen
                                            ? 'collapseSubsections'
                                            : 'expandSubsections',
                                        { title: section.title },
                                    )}
                                    className="top-1"
                                    onClick={() => {
                                        onToggleSection(section.id, !isOpen);
                                    }}
                                >
                                    <ChevronRightIcon
                                        className={cn(
                                            'transition-transform',
                                            isOpen ? 'rotate-90' : 'rotate-180',
                                        )}
                                    />
                                </SidebarMenuAction>
                            ) : null}
                            {isOpen && children.length > 0 ? (
                                <SidebarMenuSub className="me-0 pe-0">
                                    {children.map((child) => (
                                        <SidebarMenuSubItem
                                            data-outline="section"
                                            key={child.id}
                                        >
                                            <SidebarMenuSubButton
                                                asChild
                                                className="h-auto py-1"
                                                isActive={
                                                    child.id === activeSection
                                                }
                                            >
                                                {sectionLink(child)}
                                            </SidebarMenuSubButton>
                                        </SidebarMenuSubItem>
                                    ))}
                                </SidebarMenuSub>
                            ) : null}
                        </SidebarMenuSubItem>
                    );
                })}
            </SidebarMenuSub>
        ) : null;
    const actions = isEditing ? (
        <EntryActions node={leaf} structure={structure}>
            <SidebarMenuAction
                aria-label={t('moreActions', { title: entry.label })}
                className={cn(
                    'inset-s-1 inset-e-auto',
                    isNested &&
                        'top-1 group-focus-within/menu-sub-item:opacity-100 group-hover/menu-sub-item:opacity-100 data-[state=open]:opacity-100 md:opacity-0',
                )}
                showOnHover={!isNested}
            >
                <EllipsisIcon />
            </SidebarMenuAction>
        </EntryActions>
    ) : null;
    return isNested ? (
        <SidebarMenuSubItem
            className={LAZY_ITEM}
            data-outline={leaf.kind}
            data-outline-key={key}
            data-planned={entry.planned}
        >
            <SidebarMenuSubButton
                asChild
                className={cn(
                    'h-auto py-1',
                    toggle && 'pe-6',
                    isEditing && 'ps-7',
                )}
                isActive={isActive}
            >
                {link}
            </SidebarMenuSubButton>
            {toggle}
            {actions}
            {sectionList}
        </SidebarMenuSubItem>
    ) : (
        <SidebarMenuItem
            className={LAZY_ITEM}
            data-outline={leaf.kind}
            data-outline-key={key}
            data-outline-level="top"
            data-planned={entry.planned}
        >
            <SidebarMenuButton
                asChild
                className={cn(
                    'h-auto py-1.5',
                    toggle
                        ? 'group-has-data-[sidebar=menu-action]/menu-item:pe-6'
                        : 'group-has-data-[sidebar=menu-action]/menu-item:pe-2',
                    isEditing && 'ps-8',
                )}
                isActive={isActive}
            >
                {link}
            </SidebarMenuButton>
            {toggle}
            {actions}
            {sectionList}
        </SidebarMenuItem>
    );
});

function activityAt(outline: Outline, page: null | number): Activity {
    if (page === null) return NO_ACTIVITY;
    const { chapter, note, section } = outline.locate(page);
    if (chapter) {
        return {
            key: `${EntryKind.Chapter}-${String(chapter.number)}`,
            part: chapter.part,
            section: section?.id ?? null,
        };
    }
    if (note) {
        return {
            key: `${EntryKind.Note}-${String(note.number)}`,
            part: null,
            section: section?.id ?? null,
        };
    }
    return NO_ACTIVITY;
}

function initiallyOpen(
    structure: readonly BookNode[],
    keys: ReadonlyMap<BookNode, string>,
    activePart: null | string,
): ReadonlySet<string> {
    const open = new Set<string>();
    for (const node of structure) {
        const key = keys.get(node);
        if (
            key !== undefined &&
            node.kind === EntryKind.Part &&
            node.children.some((leaf) => !leafEntry(leaf).planned)
        ) {
            open.add(key);
        }
    }
    if (activePart !== null) open.add(activePart);
    return open;
}

function leavesWithSections(structure: readonly BookNode[]): string[] {
    return structure.flatMap((node) => {
        const leaves = node.kind === EntryKind.Part ? node.children : [node];
        return leaves
            .filter((leaf) => topSections(leafEntry(leaf).sections).length > 0)
            .map((leaf) => leafKey(leaf));
    });
}

function parentSectionIds(structure: readonly BookNode[]): string[] {
    return structure.flatMap((node) =>
        (node.kind === EntryKind.Part ? node.children : [node]).flatMap(
            (leaf) => {
                const sections = topSections(leafEntry(leaf).sections);
                return sections.length === 0
                    ? []
                    : sectionGroups(sections)
                          .filter(({ children }) => children.length > 0)
                          .map(({ section }) => section.id);
            },
        ),
    );
}

function partIdentities(
    structure: readonly BookNode[],
    keys: ReadonlyMap<BookNode, string>,
): string[] {
    return structure.flatMap((node) => {
        const key = keys.get(node);
        return key !== undefined && node.kind === EntryKind.Part ? key : [];
    });
}

function partKeyOf(
    structure: readonly BookNode[],
    keys: ReadonlyMap<BookNode, string>,
    part: null | number,
): null | string {
    if (part === null) return null;
    const node = structure.find(
        (candidate) =>
            candidate.kind === EntryKind.Part && candidate.part.number === part,
    );
    return node ? (keys.get(node) ?? null) : null;
}

function sectionGroups(sections: readonly SnapshotSection[]): SectionGroup[] {
    const top = Math.min(...sections.map((section) => section.level));
    const groups: { children: SnapshotSection[]; section: SnapshotSection }[] =
        [];
    for (const section of sections) {
        const last = groups.at(-1);
        if (last && section.level > top) last.children.push(section);
        else groups.push({ children: [], section });
    }
    return groups;
}

function topSections(sections: readonly SnapshotSection[]): SnapshotSection[] {
    if (sections.length === 0) return [];
    const top = Math.min(...sections.map((section) => section.level));
    return sections.filter((section) => section.level <= top + 1);
}
