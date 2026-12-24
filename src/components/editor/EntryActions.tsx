'use client';

import {
    ArrowDownIcon,
    ArrowUpIcon,
    FilePenLineIcon,
    FilePlusIcon,
    PlusIcon,
    TextCursorInputIcon,
    Trash2Icon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

import type { FrozenTarget } from '~/components/editor/EntryDialogs';
import type { Translator } from '~/lib/i18n/Translator';

import { EVERY_KIND } from '~/components/editor/entryKinds';
import {
    StructureDialogKind,
    useStructureDialogs,
} from '~/components/editor/StructureDialogs';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { REBUILD_FIRST, useBookEdits } from '~/hooks/useBookEdits';
import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import { editHref } from '~/lib/book/editing/editTargets';
import { identityOf } from '~/lib/book/editing/entryIdentity';
import {
    type EntryRef,
    expectationOf,
    type Placement,
    PlacementPosition,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import {
    adjacentPlacement,
    MoveDirection,
    refOf,
} from '~/lib/book/editing/structurePlacement';
import { EntryKind } from '~/lib/book/snapshot';
import { type LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export interface EntryActionsProps {
    readonly children: ReactNode;
    readonly node: BookNode;
    readonly structure: readonly BookNode[];
}

interface MenuLanguage {
    readonly format: LocaleFormat;
    readonly t: Translator<'editor'>;
}

interface MenuTarget extends Omit<FrozenTarget, 'manifestSha'> {
    readonly consequence: string;
    readonly down: null | Placement;
    readonly file: null | string;
    readonly isInPart: boolean;
    readonly isPlannedLeaf: boolean;
    readonly label: null | string;
    readonly manifestSha: null | string;
    readonly name: string;
    readonly partNumber: null | number;
    readonly ref: EntryRef;
    readonly title: string;
    readonly up: null | Placement;
}

const CHAPTERS_ONLY = [EntryKind.Chapter];

export function EntryActions({ children, node, structure }: EntryActionsProps) {
    const edits = useBookEdits();
    const openDialog = useStructureDialogs();
    const format = useFormat();
    const t = useTranslations('editor');
    const currentTarget = () =>
        targetOf(node, structure, edits.manifestSha, { format, t });
    const [frozen, setFrozen] = useState<MenuTarget | null>(null);
    const target = frozen ?? currentTarget();
    const manifestSha = target.manifestSha;
    const isReady = manifestSha !== null && !edits.isBusy;
    const frozenBase = {
        expectation: target.expectation,
        identity: target.identity,
    };
    const move = (placement: null | Placement) => {
        if (placement === null || manifestSha === null) return;
        void edits.change(
            { entry: target.ref, op: StructureOp.Move, placement },
            { expectation: target.expectation, manifestSha },
            t('edits.moved', { name: target.name }),
        );
    };
    const insert = (placement: Placement, where: string) => {
        if (manifestSha === null) return;
        openDialog({
            frozen: { ...frozenBase, manifestSha },
            kind: StructureDialogKind.Insert,
            kinds: target.isInPart ? CHAPTERS_ONLY : EVERY_KIND,
            placement,
            where,
        });
    };

    return (
        <DropdownMenu
            onOpenChange={(isOpen) => {
                setFrozen(isOpen ? currentTarget() : null);
            }}
        >
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                {isReady ? null : (
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                        {t(REBUILD_FIRST)}
                    </DropdownMenuLabel>
                )}
                {target.file ? (
                    <DropdownMenuItem asChild>
                        <Link href={editHref(target.file)}>
                            <FilePenLineIcon />
                            {t('menu.edit')}
                        </Link>
                    </DropdownMenuItem>
                ) : null}
                {target.isPlannedLeaf ? (
                    <DropdownMenuItem
                        disabled={!isReady}
                        onSelect={() => {
                            if (manifestSha !== null) {
                                void edits.startWriting(target.ref, {
                                    expectation: target.expectation,
                                    manifestSha,
                                });
                            }
                        }}
                    >
                        <FilePlusIcon />
                        {t('menu.startWriting')}
                    </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                    disabled={!isReady}
                    onSelect={() => {
                        if (manifestSha === null) return;
                        openDialog({
                            entry: target.ref,
                            frozen: { ...frozenBase, manifestSha },
                            kind: StructureDialogKind.Rename,
                            label: target.label,
                            title: target.title,
                            writesHeading: target.file !== null,
                        });
                    }}
                >
                    <TextCursorInputIcon />
                    {t('menu.rename')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    disabled={!isReady || target.up === null}
                    onSelect={() => {
                        move(target.up);
                    }}
                >
                    <ArrowUpIcon />
                    {t('menu.moveUp')}
                </DropdownMenuItem>
                <DropdownMenuItem
                    disabled={!isReady || target.down === null}
                    onSelect={() => {
                        move(target.down);
                    }}
                >
                    <ArrowDownIcon />
                    {t('menu.moveDown')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    disabled={!isReady}
                    onSelect={() => {
                        insert(
                            {
                                position: PlacementPosition.Before,
                                target: target.ref,
                            },
                            t('menu.where.before', { name: target.name }),
                        );
                    }}
                >
                    <PlusIcon />
                    {t('menu.addBefore')}
                </DropdownMenuItem>
                <DropdownMenuItem
                    disabled={!isReady}
                    onSelect={() => {
                        insert(
                            {
                                position: PlacementPosition.After,
                                target: target.ref,
                            },
                            t('menu.where.after', { name: target.name }),
                        );
                    }}
                >
                    <PlusIcon />
                    {t('menu.addAfter')}
                </DropdownMenuItem>
                {target.partNumber === null ? null : (
                    <DropdownMenuItem
                        disabled={!isReady}
                        onSelect={() => {
                            if (
                                manifestSha === null ||
                                target.partNumber === null
                            ) {
                                return;
                            }
                            openDialog({
                                frozen: { ...frozenBase, manifestSha },
                                kind: StructureDialogKind.Insert,
                                kinds: CHAPTERS_ONLY,
                                placement: {
                                    part: target.partNumber,
                                    position: PlacementPosition.End,
                                },
                                where: t('menu.where.endOfPart', {
                                    name: target.name,
                                }),
                            });
                        }}
                    >
                        <PlusIcon />
                        {t('menu.addToPart')}
                    </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    disabled={!isReady}
                    onSelect={() => {
                        if (manifestSha === null) return;
                        openDialog({
                            consequence: target.consequence,
                            entry: target.ref,
                            frozen: { ...frozenBase, manifestSha },
                            kind: StructureDialogKind.Remove,
                            name: target.name,
                        });
                    }}
                    variant="destructive"
                >
                    <Trash2Icon />
                    {t('menu.remove')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function targetOf(
    node: BookNode,
    structure: readonly BookNode[],
    manifestSha: null | string,
    { format, t }: MenuLanguage,
): MenuTarget {
    const ref = refOf(node);
    const shared = {
        down: adjacentPlacement(structure, ref, MoveDirection.Down),
        expectation: expectationOf(node),
        identity: identityOf(node),
        manifestSha,
        ref,
        up: adjacentPlacement(structure, ref, MoveDirection.Up),
    };
    if (node.kind === EntryKind.Part) {
        const count = node.children.length;
        return {
            ...shared,
            consequence: t('menu.removes.part', {
                chapters: format.count(count),
                count,
            }),
            file: null,
            isInPart: false,
            isPlannedLeaf: false,
            label: null,
            name: `${node.part.label}: ${node.part.title}`,
            partNumber: node.part.number,
            title: node.part.title,
        };
    }
    const entry = leafEntry(node);
    const file = entry.planned ? null : (entry.file ?? null);
    return {
        ...shared,
        consequence:
            file === null
                ? t('menu.removes.planned')
                : t('menu.removes.written', { file }),
        file,
        isInPart: structure.some(
            (candidate) =>
                candidate.kind === EntryKind.Part &&
                candidate.children.includes(node),
        ),
        isPlannedLeaf: entry.planned,
        label: node.kind === EntryKind.Note ? entry.label : null,
        name: entry.title ? `${entry.label}: ${entry.title}` : entry.label,
        partNumber: null,
        title: entry.title,
    };
}
