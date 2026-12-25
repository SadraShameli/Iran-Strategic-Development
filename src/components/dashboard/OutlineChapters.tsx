'use client';

import { cn } from 'cn';
import { NotebookTextIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { PickerGroup } from '~/lib/book/outlinePicker';

import { Persian } from '~/components/book/Persian';
import { FIT_WIDTH, OutlineOption } from '~/components/dashboard/OutlineOption';
import { ScrollArea } from '~/components/ui/scroll-area';
import { entryName, entryTitle } from '~/lib/book/labels';
import { NavKind, type NavNode } from '~/lib/book/outlineTree';

export const CHAPTERS_ID = 'outline-chapters';

export function OutlineChapters({
    activeId,
    groups,
    hereId,
    isHidden,
    onChoose,
    onGo,
}: Readonly<{
    activeId: null | string;
    groups: readonly PickerGroup[];
    hereId: null | string;
    isHidden: boolean;
    onChoose: (node: NavNode) => void;
    onGo: (node: NavNode) => void;
}>) {
    const t = useTranslations('dashboard.navigator');
    return (
        <ScrollArea
            className={cn(
                'min-h-0 md:border-e',
                FIT_WIDTH,
                isHidden && 'max-md:hidden',
            )}
        >
            <div
                aria-label={t('chapters')}
                className="flex flex-col gap-3 p-2"
                id={CHAPTERS_ID}
                role="listbox"
            >
                {groups.map((group) => (
                    <div
                        aria-label={
                            group.part ? entryName(group.part) : undefined
                        }
                        className="flex flex-col gap-0.5"
                        key={group.part?.id ?? group.entries[0]?.id}
                        role="group"
                    >
                        {group.part ? <PartHeading part={group.part} /> : null}
                        {group.entries.map((node) => (
                            <OutlineOption
                                isActive={node.id === activeId}
                                isHere={node.id === hereId}
                                key={node.id}
                                node={node}
                                onActivate={() => {
                                    onChoose(node);
                                }}
                                onDoubleClick={() => {
                                    onGo(node);
                                }}
                            >
                                <EntryLine node={node} />
                            </OutlineOption>
                        ))}
                    </div>
                ))}
            </div>
        </ScrollArea>
    );
}

function EntryLine({ node }: Readonly<{ node: NavNode }>) {
    return (
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {node.kind === NavKind.Note ? (
                    <NotebookTextIcon aria-hidden className="size-3" />
                ) : null}
                {node.label}
            </span>
            <span
                className={cn(
                    'w-full text-start text-sm',
                    node.planned && 'text-muted-foreground',
                )}
            >
                {entryTitle(node)}
            </span>
        </span>
    );
}

function PartHeading({ part }: Readonly<{ part: NavNode }>) {
    return (
        <Persian
            as="div"
            className="sticky top-0 z-10 bg-popover px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground"
        >
            {entryName(part)}
        </Persian>
    );
}
