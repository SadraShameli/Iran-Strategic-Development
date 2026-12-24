'use client';

import { ChevronDownIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { OutlineLocation } from '~/lib/book/outline';
import type { SnapshotSection } from '~/lib/book/snapshot';

import { BookLink } from '~/components/book/BookLink';
import { bookHref, scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import {
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '~/components/ui/breadcrumb';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { NavKind, type NavNode } from '~/lib/book/outlineTree';
import { useFormat } from '~/lib/i18n/useFormat';

export interface LocationCrumbsProps {
    readonly location: null | OutlineLocation;
    readonly tree?: readonly NavNode[];
}

interface CrumbMenuProps {
    readonly currentId: string;
    readonly label: string;
    readonly siblings: readonly NavNode[];
}

const NO_NODES: readonly NavNode[] = [];

export function LocationCrumbs({
    location,
    tree = NO_NODES,
}: LocationCrumbsProps) {
    const t = useTranslations('dashboard.crumbs');
    const entry = location?.chapter ?? location?.note;
    if (!location || !entry) return null;
    const { part, section } = location;
    const topSection = section
        ? topLevelSection(entry.sections, section)
        : null;
    const title = entry.title ? `${entry.label}: ${entry.title}` : entry.label;
    const chapterCrumb = <Persian className="block truncate">{title}</Persian>;
    const entryId = `${location.chapter ? NavKind.Chapter : NavKind.Note}-${String(entry.number)}`;
    const partNode = part
        ? tree.find((node) => node.id === `part-${String(part.number)}`)
        : undefined;
    const chapterSiblings = part
        ? (partNode?.children ?? NO_NODES)
        : tree.filter((node) => node.kind !== NavKind.Part);
    const chapterNode = chapterSiblings.find((node) => node.id === entryId);
    return (
        <>
            {part ? (
                <>
                    <BreadcrumbItem className="hidden shrink-0 @2xl/bar:inline-flex">
                        <BreadcrumbLink asChild>
                            <BookLink
                                destination={{ page: part.page }}
                                href={bookHref({ page: part.page })}
                                title={part.title}
                            >
                                <Persian>{part.label}</Persian>
                            </BookLink>
                        </BreadcrumbLink>
                        <CrumbMenu
                            currentId={`part-${String(part.number)}`}
                            label={t('choosePart')}
                            siblings={tree.filter(
                                (node) => node.kind === NavKind.Part,
                            )}
                        />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator className="hidden shrink-0 @2xl/bar:flex" />
                </>
            ) : null}
            <BreadcrumbItem className="min-w-0">
                {topSection ? (
                    <BreadcrumbLink asChild className="min-w-0">
                        <BookLink
                            destination={{ page: entry.pages.start }}
                            href={bookHref({ page: entry.pages.start })}
                            title={title}
                        >
                            {chapterCrumb}
                        </BookLink>
                    </BreadcrumbLink>
                ) : (
                    <BreadcrumbPage className="min-w-0">
                        {chapterCrumb}
                    </BreadcrumbPage>
                )}
                <CrumbMenu
                    currentId={entryId}
                    label={t('chooseChapter')}
                    siblings={chapterSiblings}
                />
            </BreadcrumbItem>
            {topSection ? (
                <>
                    <BreadcrumbSeparator className="hidden shrink-0 @lg/bar:flex" />
                    <BreadcrumbItem className="hidden min-w-0 @lg/bar:inline-flex">
                        <BreadcrumbLink asChild className="min-w-0">
                            <BookLink
                                destination={{
                                    page: topSection.page,
                                    top: topSection.top,
                                }}
                                href={bookHref({ page: topSection.page })}
                                title={topSection.title}
                            >
                                <Persian className="block truncate">
                                    {topSection.title}
                                </Persian>
                            </BookLink>
                        </BreadcrumbLink>
                        <CrumbMenu
                            currentId={`${entryId}/${topSection.id}`}
                            label={t('chooseSection')}
                            siblings={chapterNode?.children ?? NO_NODES}
                        />
                    </BreadcrumbItem>
                </>
            ) : null}
        </>
    );
}

function CrumbMenu({ currentId, label, siblings }: CrumbMenuProps) {
    const format = useFormat();
    if (siblings.length < 2) return null;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    aria-label={label}
                    className="size-5 shrink-0 text-muted-foreground"
                    size="icon-xs"
                    variant="ghost"
                >
                    <ChevronDownIcon className="size-3" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="max-h-80 w-80 overflow-y-auto"
            >
                {siblings.map((node) => (
                    <DropdownMenuItem
                        asChild
                        className="justify-between gap-3"
                        key={node.id}
                    >
                        <BookLink
                            aria-current={
                                node.id === currentId ? 'true' : undefined
                            }
                            destination={
                                node.top === null
                                    ? { page: node.page }
                                    : { page: node.page, top: node.top }
                            }
                            href={
                                node.scope
                                    ? scopeHref(node.scope)
                                    : bookHref({ page: node.page })
                            }
                        >
                            <Persian
                                className={
                                    node.id === currentId
                                        ? 'min-w-0 flex-1 truncate font-semibold'
                                        : 'min-w-0 flex-1 truncate'
                                }
                            >
                                {node.label
                                    ? `${node.label}: ${node.title}`
                                    : node.title}
                            </Persian>
                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                {format.number(node.page)}
                            </span>
                        </BookLink>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function topLevelSection(
    sections: readonly SnapshotSection[],
    section: SnapshotSection,
): SnapshotSection {
    const top = Math.min(...sections.map((candidate) => candidate.level));
    const index = sections.findIndex(
        (candidate) => candidate.id === section.id,
    );
    return (
        sections
            .slice(0, index + 1)
            .findLast((candidate) => candidate.level === top) ?? section
    );
}
