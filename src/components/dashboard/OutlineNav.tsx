'use client';

import { cn } from 'cn';
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BookLink } from '~/components/book/BookLink';
import { bookHref, scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import {
    OutlineRow,
    OutlineRowButton,
    OutlineSubList,
    RowActions,
    RowChevron,
    RowToggle,
    StickyLevel,
} from '~/components/dashboard/OutlineRow';
import { EntryActions } from '~/components/editor/EntryActions';
import { LeafBadge, PlannedBadge } from '~/components/entry/EntryBadges';
import { Button } from '~/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { CutText, CutTextTooltip } from '~/components/ui/cut-text';
import {
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuSubItem,
} from '~/components/ui/sidebar';
import { IconTooltip } from '~/components/ui/tooltip';
import {
    type BookLeaf,
    bookLeaves,
    type BookNode,
    type BookPartNode,
    bookStructure,
    leafEntry,
    leafKey,
    leafScope,
} from '~/lib/book/editing/bookStructure';
import { identityKeys } from '~/lib/book/editing/entryIdentity';
import { entryName, entryTitle } from '~/lib/book/labels';
import { Outline } from '~/lib/book/outline';
import { withRow } from '~/lib/book/outlinePicker';
import { sectionGroups, shownSection } from '~/lib/book/outlineSections';
import {
    type BookSnapshot,
    EntryKind,
    type SnapshotSection,
} from '~/lib/book/snapshot';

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
    readonly activePart: null | number;
    readonly activeSection: null | string;
    readonly identity: string;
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

const NO_ACTIVITY: Activity = { key: null, part: null, section: null };
const NO_SECTIONS: readonly SnapshotSection[] = [];
const ROOM_AROUND_PX = 72;
const LAZY_ITEM =
    '[contain-intrinsic-block-size:auto_2rem] [content-visibility:auto] pointer-coarse:[contain-intrinsic-block-size:auto_2.75rem]';

export function OutlineNav({ activePage, snapshot }: OutlineNavProps) {
    const t = useTranslations('dashboard.outline');
    const structure = useMemo(() => bookStructure(snapshot), [snapshot]);
    const hasEntries = structure.length > 0;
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

    const [openSections, setOpenSections] = useState<ReadonlySet<string>>(
        new Set(),
    );

    const { key: activeKey } = activity;
    const [followed, setFollowed] = useState({ activeKey, activePart });
    if (
        followed.activeKey !== activeKey ||
        followed.activePart !== activePart
    ) {
        setFollowed({ activeKey, activePart });
        if (followed.activePart !== activePart) {
            setOpenParts((open) => withActive(open, activePart));
        }
        if (followed.activeKey !== activeKey) {
            setOpenLeaves((open) => withActive(open, activeKey));
        }
    }

    const onToggle = useCallback((part: string, isOpen: boolean) => {
        setOpenParts((open) => withRow(open, part, isOpen));
    }, []);

    const onToggleLeaf = useCallback((leaf: string, isOpen: boolean) => {
        setOpenLeaves((open) => withRow(open, leaf, isOpen));
    }, []);

    const onToggleSection = useCallback((section: string, isOpen: boolean) => {
        setOpenSections((open) => withRow(open, section, isOpen));
    }, []);

    const expandAll = useCallback(() => {
        setOpenParts(new Set(partIdentities(structure, keys)));
        setOpenLeaves(new Set(leavesWithSections(structure)));
        setOpenSections(new Set(parentSectionIds(structure)));
    }, [structure, keys]);

    const listRef = useRef<HTMLUListElement>(null);

    const scrolledTo = useRef(NO_ACTIVITY);
    const isPlaceOpen =
        (activePart === null || openParts.has(activePart)) &&
        (activity.key === null || openLeaves.has(activity.key));

    useEffect(() => {
        if (!isPlaceOpen || scrolledTo.current === activity) return;
        scrolledTo.current = activity;
        showHere(listRef.current);
    }, [activity, isPlaceOpen]);

    const collapseAll = useCallback(() => {
        setOpenParts(new Set());
        setOpenLeaves(new Set());
        setOpenSections(new Set());
    }, []);

    return (
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <div className="flex items-center gap-0.5 pe-1">
                <SidebarGroupLabel className="min-w-0 flex-1 gap-1.5">
                    <span className="shrink-0">{t('title')}</span>
                    {hasEntries ? (
                        <CutTextTooltip text={snapshot.book.title}>
                            <Persian className="flex min-w-0 font-normal text-muted-foreground">
                                <CutText text={snapshot.book.title} />
                            </Persian>
                        </CutTextTooltip>
                    ) : null}
                </SidebarGroupLabel>
                {hasEntries ? (
                    <>
                        <IconTooltip label={t('expandAll')}>
                            <Button
                                aria-label={t('expandAll')}
                                onClick={expandAll}
                                size="icon-xs"
                                variant="ghost"
                            >
                                <ChevronsUpDownIcon />
                            </Button>
                        </IconTooltip>
                        <IconTooltip label={t('collapseAll')}>
                            <Button
                                aria-label={t('collapseAll')}
                                onClick={collapseAll}
                                size="icon-xs"
                                variant="ghost"
                            >
                                <ChevronsDownUpIcon />
                            </Button>
                        </IconTooltip>
                    </>
                ) : null}
            </div>
            <SidebarGroupContent>
                {hasEntries ? null : (
                    <p className="px-2 py-1 text-xs text-muted-foreground">
                        {t('empty')}
                    </p>
                )}
                <SidebarMenu dir="rtl" ref={listRef}>
                    {structure.map((node) =>
                        node.kind === EntryKind.Part ? (
                            <PartItem
                                activeKey={activity.key}
                                activePart={activity.part}
                                activeSection={activity.section}
                                identity={keys.get(node) ?? ''}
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
    activePart,
    activeSection,
    identity,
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
    const isHere = activePart === part.number && !(isOpen && activeKey);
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
                <OutlineRow
                    actions={
                        <EntryActions node={node} structure={structure}>
                            <RowActions
                                aria-label={t('moreActions', {
                                    title: part.label,
                                })}
                            />
                        </EntryActions>
                    }
                    sticky={isOpen ? StickyLevel.Part : StickyLevel.None}
                    toggle={
                        <span className="pointer-events-none! flex size-6 items-center justify-center pointer-coarse:size-11">
                            <RowChevron isOpen={isOpen} />
                        </span>
                    }
                >
                    <CollapsibleTrigger asChild>
                        <OutlineRowButton
                            hasActions
                            hasToggle
                            isHere={isHere}
                            text={entryName(part)}
                        >
                            <Persian className="flex min-w-0 flex-1 text-start text-xs font-medium text-muted-foreground">
                                <CutText
                                    className="pointer-coarse:whitespace-normal"
                                    text={entryName(part)}
                                />
                            </Persian>
                        </OutlineRowButton>
                    </CollapsibleTrigger>
                </OutlineRow>
                <CollapsibleContent>
                    <OutlineSubList>
                        {children.map((leaf) => (
                            <LeafItem
                                activeSection={
                                    activeKey === leafKey(leaf)
                                        ? activeSection
                                        : null
                                }
                                isActive={activeKey === leafKey(leaf)}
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
                    </OutlineSubList>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
});

const LeafItem = memo(function LeafItem({
    activeSection,
    isActive,
    isExpanded,
    isNested,
    leaf,
    onToggleLeaf,
    onToggleSection,
    openSections,
    structure,
}: LeafItemProps) {
    const t = useTranslations('dashboard.outline');
    const entry = leafEntry(leaf);
    const key = leafKey(leaf);
    const name = entryName(entry);
    const hasSections = entry.sections.length > 0;
    const isShowingSections = isExpanded && hasSections;
    const groups = isShowingSections ? sectionGroups(entry.sections) : [];
    const hereSection = isShowingSections
        ? shownSection(entry.sections, activeSection, openSections)
        : null;
    const Item = isNested ? SidebarMenuSubItem : SidebarMenuItem;

    return (
        <Item
            className={LAZY_ITEM}
            data-outline={leaf.kind}
            data-outline-key={key}
            data-outline-level={isNested ? undefined : 'top'}
            data-planned={entry.planned}
        >
            <OutlineRow
                actions={
                    <EntryActions node={leaf} structure={structure}>
                        <RowActions
                            aria-label={t('moreActions', {
                                title: entry.label,
                            })}
                        />
                    </EntryActions>
                }
                sticky={
                    isShowingSections
                        ? isNested
                            ? StickyLevel.UnderPart
                            : StickyLevel.Top
                        : StickyLevel.None
                }
                toggle={
                    hasSections ? (
                        <RowToggle
                            isOpen={isExpanded}
                            label={t(
                                isExpanded
                                    ? 'collapseSections'
                                    : 'expandSections',
                                { title: entry.label },
                            )}
                            onToggle={() => {
                                onToggleLeaf(key, !isExpanded);
                            }}
                        />
                    ) : null
                }
            >
                <OutlineRowButton
                    asChild
                    hasActions
                    hasToggle={hasSections}
                    isActive={isActive}
                    isHere={isActive && hereSection === null}
                    text={name}
                >
                    <BookLink
                        destination={{ page: entry.pages.start }}
                        href={scopeHref(leafScope(leaf))}
                    >
                        <LeafBadge
                            className={cn(
                                'text-[0.6875rem] group-hover/row:bg-card',
                                isActive && 'bg-card',
                            )}
                            leaf={leaf}
                        />
                        <Persian
                            className={cn(
                                'flex min-w-0 flex-1 text-start text-[0.8125rem]/6',
                                entry.planned && 'text-muted-foreground',
                            )}
                        >
                            <CutText
                                className="pointer-coarse:whitespace-normal"
                                text={entryTitle(entry)}
                            />
                        </Persian>
                        {entry.planned ? (
                            <PlannedBadge className="h-5 px-1.5 text-[0.6875rem]" />
                        ) : null}
                    </BookLink>
                </OutlineRowButton>
            </OutlineRow>
            {isShowingSections ? (
                <OutlineSubList>
                    {groups.map(({ children, section }) => (
                        <SectionItem
                            hereSection={hereSection}
                            isOpen={openSections.has(section.id)}
                            key={section.id}
                            onToggle={onToggleSection}
                            section={section}
                            subsections={children}
                        />
                    ))}
                </OutlineSubList>
            ) : null}
        </Item>
    );
});

function activityAt(outline: Outline, page: null | number): Activity {
    if (page === null) return NO_ACTIVITY;
    const { chapter, note, part, section } = outline.locate(page);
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
    return part ? { ...NO_ACTIVITY, part: part.number } : NO_ACTIVITY;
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
    return bookLeaves(structure)
        .filter((leaf) => leafEntry(leaf).sections.length > 0)
        .map((leaf) => leafKey(leaf));
}

function parentSectionIds(structure: readonly BookNode[]): string[] {
    return bookLeaves(structure).flatMap((leaf) =>
        sectionGroups(leafEntry(leaf).sections)
            .filter(({ children }) => children.length > 0)
            .map(({ section }) => section.id),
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

function SectionItem({
    hereSection,
    isOpen = false,
    onToggle,
    section,
    subsections = NO_SECTIONS,
}: Readonly<{
    hereSection: null | string;
    isOpen?: boolean;
    onToggle: (section: string, isOpen: boolean) => void;
    section: SnapshotSection;
    subsections?: readonly SnapshotSection[];
}>) {
    const t = useTranslations('dashboard.outline');
    const hasToggle = subsections.length > 0;
    return (
        <SidebarMenuSubItem data-outline="section">
            <OutlineRow
                toggle={
                    hasToggle ? (
                        <RowToggle
                            isOpen={isOpen}
                            label={t(
                                isOpen
                                    ? 'collapseSubsections'
                                    : 'expandSubsections',
                                { title: section.title },
                            )}
                            onToggle={() => {
                                onToggle(section.id, !isOpen);
                            }}
                        />
                    ) : null
                }
            >
                <OutlineRowButton
                    asChild
                    hasActions={false}
                    hasToggle={hasToggle}
                    isHere={section.id === hereSection}
                    text={section.title}
                >
                    <BookLink
                        destination={{ page: section.page, top: section.top }}
                        href={bookHref({ page: section.page })}
                    >
                        <Persian className="flex w-full min-w-0 text-start text-xs/5">
                            <CutText
                                className="pointer-coarse:whitespace-normal"
                                text={section.title}
                            />
                        </Persian>
                    </BookLink>
                </OutlineRowButton>
            </OutlineRow>
            {isOpen && hasToggle ? (
                <OutlineSubList>
                    {subsections.map((child) => (
                        <SectionItem
                            hereSection={hereSection}
                            key={child.id}
                            onToggle={onToggle}
                            section={child}
                        />
                    ))}
                </OutlineSubList>
            ) : null}
        </SidebarMenuSubItem>
    );
}

function showHere(list: HTMLElement | null): void {
    const row = list?.querySelector('[aria-current="location"]');
    const scroller = list?.closest('[data-slot="scroll-area-viewport"]');
    if (!row || !scroller) return;
    const { bottom, top } = scroller.getBoundingClientRect();
    const place = row.getBoundingClientRect();
    if (place.top < top + ROOM_AROUND_PX) {
        scroller.scrollTop += place.top - top - ROOM_AROUND_PX;
    } else if (place.bottom > bottom - ROOM_AROUND_PX) {
        scroller.scrollTop += place.bottom - bottom + ROOM_AROUND_PX;
    }
}

function withActive(
    open: ReadonlySet<string>,
    active: null | string,
): ReadonlySet<string> {
    return active === null || open.has(active)
        ? open
        : withRow(open, active, true);
}
