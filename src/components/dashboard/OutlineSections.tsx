'use client';

import { cn } from 'cn';
import {
    ArrowLeftIcon,
    ChevronDownIcon,
    ChevronRightIcon,
    CornerDownLeftIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type RefCallback, useCallback } from 'react';

import { BookText } from '~/components/book/BookText';
import { FIT_WIDTH, OutlineOption } from '~/components/dashboard/OutlineOption';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import { ScrollArea } from '~/components/ui/scroll-area';
import { entryTitle } from '~/lib/book/labels';
import type { PickerRow } from '~/lib/book/outlinePicker';
import { NavKind, type NavNode } from '~/lib/book/outlineTree';
import type { MessageKey } from '~/lib/i18n/Translator';

export const SECTIONS_ID = 'outline-sections';

const OPEN_LABEL: Readonly<Record<NavKind, MessageKey<'dashboard.navigator'>>> =
    {
        [NavKind.Chapter]: 'openChapter',
        [NavKind.Note]: 'openNote',
        [NavKind.Part]: 'openPart',
        [NavKind.Section]: 'openSection',
        [NavKind.Subsection]: 'openSubsection',
    };

export function OutlineSections({
    activeId,
    entry,
    hereId,
    isHidden,
    onActivate,
    onBack,
    onGo,
    onToggle,
    open,
    rows,
}: Readonly<{
    activeId: null | string;
    entry: NavNode | null;
    hereId: null | string;
    isHidden: boolean;
    onActivate: (node: NavNode) => void;
    onBack: () => void;
    onGo: (node: NavNode) => void;
    onToggle: (node: NavNode, isOpening: boolean) => void;
    open: ReadonlySet<string>;
    rows: readonly PickerRow[];
}>) {
    const t = useTranslations('dashboard.navigator');
    const showHere = useCallback<RefCallback<HTMLElement>>((list) => {
        list?.querySelector('[aria-current="location"]')?.scrollIntoView({
            block: 'center',
        });
    }, []);
    if (!entry) return null;
    return (
        <div
            className={cn('flex min-h-0 flex-col', isHidden && 'max-md:hidden')}
        >
            <div className="flex flex-col gap-3 border-b p-4">
                <Button
                    className="self-start md:hidden"
                    onClick={onBack}
                    size="sm"
                    variant="ghost"
                >
                    <ArrowLeftIcon className="rtl:rotate-180" />
                    {t('allChapters')}
                </Button>
                <div className="flex flex-row-reverse items-start justify-between gap-4">
                    <Button
                        onClick={() => {
                            onGo(entry);
                        }}
                        size="sm"
                    >
                        <CornerDownLeftIcon />
                        {t(OPEN_LABEL[entry.kind])}
                    </Button>
                    <div className="flex min-w-0 flex-col gap-1">
                        <BookText
                            className="text-xs text-muted-foreground"
                            text={entry.label}
                        />
                        <BookText
                            className="text-lg/snug font-semibold"
                            text={entryTitle(entry)}
                        />
                    </div>
                </div>
            </div>
            {rows.length === 0 ? (
                <Empty className="min-h-0 flex-1">
                    <EmptyHeader>
                        <EmptyTitle>
                            {t(entry.planned ? 'notWritten' : 'noSections')}
                        </EmptyTitle>
                        <EmptyDescription>
                            {t(
                                entry.planned
                                    ? 'notWrittenHint'
                                    : 'noSectionsHint',
                            )}
                        </EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : (
                <ScrollArea
                    className={cn('min-h-0 flex-1', FIT_WIDTH)}
                    key={entry.id}
                >
                    <div
                        aria-label={t('sections')}
                        className="flex flex-col gap-0.5 p-2"
                        id={SECTIONS_ID}
                        ref={showHere}
                        role="listbox"
                    >
                        {rows.map(({ depth, node }) => (
                            <OutlineOption
                                className={cn(
                                    depth > 0 && 'ps-9 text-muted-foreground',
                                )}
                                isActive={node.id === activeId}
                                isHere={node.id === hereId}
                                key={node.id}
                                node={node}
                                onActivate={() => {
                                    onActivate(node);
                                    onGo(node);
                                }}
                            >
                                <Disclosure
                                    isOpen={open.has(node.id)}
                                    node={node}
                                    onToggle={onToggle}
                                />
                                <BookText
                                    className={cn(
                                        'min-w-0 flex-1 text-start',
                                        depth === 0
                                            ? 'text-sm font-medium'
                                            : 'text-sm',
                                    )}
                                    text={node.title}
                                />
                            </OutlineOption>
                        ))}
                    </div>
                </ScrollArea>
            )}
        </div>
    );
}

function Disclosure({
    isOpen,
    node,
    onToggle,
}: Readonly<{
    isOpen: boolean;
    node: NavNode;
    onToggle: (node: NavNode, isOpening: boolean) => void;
}>) {
    if (node.children.length === 0) {
        return <span aria-hidden className="size-4 shrink-0" />;
    }
    const Icon = isOpen ? ChevronDownIcon : ChevronRightIcon;
    return (
        <span
            aria-hidden
            className="-m-1 shrink-0 rounded-sm p-1 text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:-m-3.5 pointer-coarse:p-3.5"
            onClick={(event) => {
                event.stopPropagation();
                onToggle(node, !isOpen);
            }}
        >
            <Icon className={cn('size-4', !isOpen && 'rtl:rotate-180')} />
        </span>
    );
}
