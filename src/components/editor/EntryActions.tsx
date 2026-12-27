'use client';

import {
    ArrowDownIcon,
    ArrowUpIcon,
    BookMinusIcon,
    CornerUpRightIcon,
    FilePenLineIcon,
    FilePlusIcon,
    PlusIcon,
    TextCursorInputIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactElement, type ReactNode, useRef, useState } from 'react';

import { EVERY_KIND } from '~/components/editor/entryKinds';
import { freeze } from '~/components/editor/frozenTarget';
import { standingPlace } from '~/components/editor/standingPlace';
import {
    StructureDialogKind,
    type StructureDialogRequest,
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
import { IconTooltip } from '~/components/ui/tooltip';
import { useBookEdits } from '~/hooks/useBookEdits';
import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import { editHref } from '~/lib/book/editing/editTargets';
import {
    PlacementPosition,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import {
    adjacentPlacement,
    MoveDirection,
    refOf,
} from '~/lib/book/editing/structurePlacement';
import { titleOf } from '~/lib/book/editing/structurePlaces';
import { EntryKind } from '~/lib/book/snapshot';
import { Link } from '~/lib/i18n/navigation';

export interface EntryActionsProps {
    readonly children: ReactElement<{ readonly 'aria-label': string }>;
    readonly node: BookNode;
    readonly structure: readonly BookNode[];
}

interface MenuTarget {
    readonly manifestSha: string;
    readonly node: BookNode;
    readonly structure: readonly BookNode[];
}

const CHAPTERS_ONLY = [EntryKind.Chapter];

export function EntryActions({ children, node, structure }: EntryActionsProps) {
    type MenuRequest = StructureDialogRequest extends infer Request
        ? Request extends StructureDialogRequest
            ? Omit<Request, 'frozen'>
            : never
        : never;
    const edits = useBookEdits();
    const openDialog = useStructureDialogs();
    const t = useTranslations('editor');
    const trigger = useRef<HTMLButtonElement>(null);
    const [frozen, setFrozen] = useState<MenuTarget | null>(null);
    const target = frozen ?? {
        manifestSha: edits.manifestSha,
        node,
        structure,
    };
    const { manifestSha } = target;
    const isReady = manifestSha !== null && !edits.isBusy;
    const isPart = target.node.kind === EntryKind.Part;
    const { file, planned } = isPart
        ? { file: undefined, planned: false }
        : leafEntry(target.node);
    const isInPart = structure.some(
        (candidate) =>
            candidate.kind === EntryKind.Part &&
            candidate.children.some((child) => child === node),
    );

    const ask = (request: MenuRequest) => {
        if (manifestSha === null) return;
        openDialog(
            {
                ...request,
                frozen: freeze(target.node, target.structure, manifestSha),
            },
            trigger.current ?? undefined,
        );
    };

    const move = async (direction: MoveDirection) => {
        const ref = refOf(target.node);
        const placement = adjacentPlacement(target.structure, ref, direction);
        if (placement === null || manifestSha === null) return;
        const { places, ...guard } = freeze(
            target.node,
            target.structure,
            manifestSha,
        );
        const place = places.nameOf(places.at(placement), target.node);
        const problem = await edits.change(
            { entry: ref, op: StructureOp.Move, placement },
            guard,
            {
                entry: guard.identity,
                message: t('edits.moved', { name: titleOf(target.node) }),
                place: standingPlace(place, target.node.kind, t),
            },
        );
        if (problem !== null) edits.tell(problem);
    };

    const moveAction = (
        icon: ReactNode,
        label: string,
        direction: MoveDirection,
    ) => (
        <ActionItem
            icon={icon}
            isPossible={
                isReady &&
                adjacentPlacement(
                    target.structure,
                    refOf(target.node),
                    direction,
                ) !== null
            }
            label={label}
            onSelect={() => {
                void move(direction);
            }}
        />
    );

    const insert = (position: PlacementPosition, isChapter: boolean) => {
        ask({
            kind: StructureDialogKind.Insert,
            kinds: isChapter ? CHAPTERS_ONLY : EVERY_KIND,
            position,
        });
    };

    return (
        <DropdownMenu
            onOpenChange={(isOpen) => {
                setFrozen(
                    isOpen && edits.manifestSha !== null
                        ? { manifestSha: edits.manifestSha, node, structure }
                        : null,
                );
            }}
        >
            <IconTooltip label={children.props['aria-label']}>
                <DropdownMenuTrigger asChild ref={trigger}>
                    {children}
                </DropdownMenuTrigger>
            </IconTooltip>
            <DropdownMenuContent align="end" className="w-60">
                {isReady ? null : (
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                        {edits.waiting}
                    </DropdownMenuLabel>
                )}
                {file === undefined || planned ? null : (
                    <DropdownMenuItem asChild>
                        <Link href={editHref(file)}>
                            <FilePenLineIcon />
                            {t('menu.edit')}
                        </Link>
                    </DropdownMenuItem>
                )}
                {planned ? (
                    <ActionItem
                        icon={<FilePlusIcon />}
                        isPossible={isReady}
                        label={t('menu.start')}
                        onSelect={() => {
                            ask({ kind: StructureDialogKind.Start });
                        }}
                    />
                ) : null}
                <ActionItem
                    icon={<TextCursorInputIcon />}
                    isPossible={isReady}
                    label={t('menu.rename')}
                    onSelect={() => {
                        ask({ kind: StructureDialogKind.Rename });
                    }}
                />
                <DropdownMenuSeparator />
                {moveAction(
                    <ArrowUpIcon />,
                    t('menu.moveUp'),
                    MoveDirection.Up,
                )}
                {moveAction(
                    <ArrowDownIcon />,
                    t('menu.moveDown'),
                    MoveDirection.Down,
                )}
                <ActionItem
                    icon={<CornerUpRightIcon className="rtl:-scale-x-100" />}
                    isPossible={isReady}
                    label={t('menu.move')}
                    onSelect={() => {
                        ask({ kind: StructureDialogKind.Move });
                    }}
                />
                <DropdownMenuSeparator />
                <ActionItem
                    icon={<PlusIcon />}
                    isPossible={isReady}
                    label={t('menu.addBefore')}
                    onSelect={() => {
                        insert(PlacementPosition.Before, isInPart);
                    }}
                />
                <ActionItem
                    icon={<PlusIcon />}
                    isPossible={isReady}
                    label={t('menu.addAfter')}
                    onSelect={() => {
                        insert(PlacementPosition.After, isInPart);
                    }}
                />
                {isPart ? (
                    <ActionItem
                        icon={<PlusIcon />}
                        isPossible={isReady}
                        label={t('menu.addToPart')}
                        onSelect={() => {
                            insert(PlacementPosition.End, true);
                        }}
                    />
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    disabled={!isReady}
                    onSelect={() => {
                        ask({ kind: StructureDialogKind.Remove });
                    }}
                    variant="destructive"
                >
                    <BookMinusIcon />
                    {t('menu.remove')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function ActionItem({
    icon,
    isPossible,
    label,
    onSelect,
}: Readonly<{
    icon: ReactNode;
    isPossible: boolean;
    label: string;
    onSelect: () => void;
}>) {
    return (
        <DropdownMenuItem disabled={!isPossible} onSelect={onSelect}>
            {icon}
            {label}
        </DropdownMenuItem>
    );
}
