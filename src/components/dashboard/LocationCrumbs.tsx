'use client';

import { cn } from 'cn';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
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
import { CutText, CutTextTooltip } from '~/components/ui/cut-text';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { IconTooltip } from '~/components/ui/tooltip';
import { entryName } from '~/lib/book/labels';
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
    const title = entryName(entry);
    const chapterCrumb = (
        <Persian className="flex min-w-0">
            <CutText text={title} />
        </Persian>
    );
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
                        <IconTooltip label={part.title}>
                            <BreadcrumbLink asChild>
                                <BookLink
                                    destination={{ page: part.page }}
                                    href={bookHref({ page: part.page })}
                                >
                                    <Persian>{part.label}</Persian>
                                </BookLink>
                            </BreadcrumbLink>
                        </IconTooltip>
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
                    <CutTextTooltip text={title}>
                        <BreadcrumbLink
                            asChild
                            className="min-w-0 @max-lg/bar:text-foreground"
                        >
                            <BookLink
                                destination={{ page: entry.pages.start }}
                                href={bookHref({ page: entry.pages.start })}
                            >
                                {chapterCrumb}
                            </BookLink>
                        </BreadcrumbLink>
                    </CutTextTooltip>
                ) : (
                    <CutTextTooltip text={title}>
                        <BreadcrumbPage className="flex min-w-0">
                            {chapterCrumb}
                        </BreadcrumbPage>
                    </CutTextTooltip>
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
                        <CutTextTooltip text={topSection.title}>
                            <BreadcrumbLink
                                asChild
                                className="min-w-0 text-foreground"
                            >
                                <BookLink
                                    aria-current="location"
                                    destination={{
                                        page: topSection.page,
                                        top: topSection.top,
                                    }}
                                    href={bookHref({ page: topSection.page })}
                                >
                                    <Persian className="flex min-w-0">
                                        <CutText text={topSection.title} />
                                    </Persian>
                                </BookLink>
                            </BreadcrumbLink>
                        </CutTextTooltip>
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
            <IconTooltip label={label}>
                <DropdownMenuTrigger asChild>
                    <Button
                        aria-label={label}
                        className="-me-1 size-5 text-muted-foreground pointer-coarse:-me-3"
                        size="icon-xs"
                        variant="ghost"
                    >
                        <ChevronDownIcon className="size-3" />
                    </Button>
                </DropdownMenuTrigger>
            </IconTooltip>
            <DropdownMenuContent
                align="start"
                className="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] w-96"
            >
                {siblings.map((node) => (
                    <DropdownMenuItem
                        asChild
                        className={cn(
                            'gap-3',
                            node.id === currentId && 'bg-accent',
                        )}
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
                            <Persian className="min-w-0 flex-1">
                                {entryName(node)}
                            </Persian>
                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                {format.number(node.page)}
                            </span>
                            <CheckIcon
                                aria-hidden
                                className={cn(
                                    'text-foreground',
                                    node.id !== currentId && 'invisible',
                                )}
                            />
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
