'use client';

import { ListTreeIcon, SearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import type { NavNode } from '~/lib/book/outlineTree';

import {
    CHAPTERS_ID,
    OutlineChapters,
} from '~/components/dashboard/OutlineChapters';
import {
    MATCHES_ID,
    OutlineMatches,
} from '~/components/dashboard/OutlineMatches';
import { optionId } from '~/components/dashboard/OutlineOption';
import {
    OutlineSections,
    SECTIONS_ID,
} from '~/components/dashboard/OutlineSections';
import { useOutlinePicker } from '~/components/dashboard/useOutlinePicker';
import { typedDirection } from '~/components/search/typedDirection';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { StateMessage } from '~/components/state/StateMessage';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from '~/components/ui/input-group';
import { SkeletonRows } from '~/components/ui/skeleton';
import { WindowClose, WindowKeys } from '~/components/ui/window-parts';
import { useIsMobile } from '~/hooks/use-mobile';
import { useIsScreen } from '~/hooks/useIsScreen';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { PickerMove, PickerPane } from '~/lib/book/outlinePicker';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

export interface OutlineNavigatorDialogProps {
    readonly activePage: null | number;
    readonly isOpen: boolean;
    readonly onGo: (node: NavNode) => void;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly status?: SnapshotStatus;
    readonly tree: readonly NavNode[];
}

const MOVES: Readonly<Record<TextDirection, ReadonlyMap<string, PickerMove>>> =
    {
        [TextDirection.LeftToRight]: new Map([
            ['ArrowDown', PickerMove.Down],
            ['ArrowLeft', PickerMove.Back],
            ['ArrowRight', PickerMove.Forward],
            ['ArrowUp', PickerMove.Up],
        ]),
        [TextDirection.RightToLeft]: new Map([
            ['ArrowDown', PickerMove.Down],
            ['ArrowLeft', PickerMove.Forward],
            ['ArrowRight', PickerMove.Back],
            ['ArrowUp', PickerMove.Up],
        ]),
    };

export function OutlineNavigatorDialog({
    activePage,
    isOpen,
    onGo,
    onOpenChange,
    status = SnapshotStatus.Ready,
    tree,
}: OutlineNavigatorDialogProps) {
    const t = useTranslations('dashboard.navigator');
    const moves = MOVES[useDirection()];
    const isMobile = useIsMobile();
    const isTouch = useIsScreen('(pointer: coarse)');
    const { remember, restore } = useReturnFocus();
    const inputRef = useRef<HTMLInputElement>(null);
    const picker = useOutlinePicker(tree, activePage);
    const { activeId, isSearching, pane } = picker;
    const hasEntries = picker.entry !== null;
    const isEmpty = !hasEntries && status === SnapshotStatus.Ready;
    const isInSections = pane === PickerPane.Sections;

    useEffect(() => {
        if (!isOpen || activeId === null) return;
        globalThis.document
            .querySelector(`#${CSS.escape(optionId(activeId))}`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [activeId, isOpen]);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            if (isSearching && picker.target === null) return;
            event.preventDefault();
            if (picker.target) onGo(picker.target);
            return;
        }
        const move = moves.get(event.key);
        if (move !== undefined && picker.move(move)) event.preventDefault();
    };

    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <DialogContent
                className="flex h-[min(88dvh,52rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(64rem,calc(100%-2rem))]"
                onCloseAutoFocus={restore}
                onEscapeKeyDown={(event) => {
                    if (!isSearching) return;
                    event.preventDefault();
                    picker.search('');
                }}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    remember();
                    picker.reset();
                    if (!isTouch && inputRef.current) inputRef.current.focus();
                    else if (event.target instanceof HTMLElement) {
                        event.target.focus();
                    }
                }}
                showCloseButton={false}
            >
                <DialogHeader className="sr-only">
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('description')}</DialogDescription>
                </DialogHeader>
                <div className="flex items-center gap-1 border-b p-3 max-md:pe-1.5 pointer-coarse:pe-1.5">
                    {isEmpty ? (
                        <h2
                            aria-hidden
                            className="flex-1 px-2 text-sm font-semibold"
                        >
                            {t('title')}
                        </h2>
                    ) : (
                        <InputGroup className="h-11 flex-1">
                            <InputGroupAddon>
                                <SearchIcon />
                            </InputGroupAddon>
                            <InputGroupInput
                                aria-activedescendant={
                                    activeId === null
                                        ? undefined
                                        : optionId(activeId)
                                }
                                aria-autocomplete="list"
                                aria-controls={
                                    isSearching
                                        ? MATCHES_ID
                                        : isInSections
                                          ? SECTIONS_ID
                                          : CHAPTERS_ID
                                }
                                aria-expanded
                                aria-label={t('search')}
                                className="text-base text-ellipsis"
                                dir={typedDirection(picker.query)}
                                onChange={(event) => {
                                    picker.search(event.target.value);
                                }}
                                onKeyDown={onKeyDown}
                                placeholder={t('searchPlaceholder')}
                                ref={inputRef}
                                role="combobox"
                                value={picker.query}
                            />
                        </InputGroup>
                    )}
                    <WindowClose />
                </div>
                {hasEntries ? (
                    isSearching ? (
                        <OutlineMatches
                            activeId={activeId}
                            hits={picker.hits}
                            onActivate={picker.chooseHit}
                            onGo={onGo}
                        />
                    ) : (
                        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                            <OutlineChapters
                                activeId={picker.entry?.id ?? null}
                                groups={picker.groups}
                                hereId={picker.hereEntryId}
                                isHidden={isInSections}
                                onChoose={(node) => {
                                    picker.chooseEntry(
                                        node,
                                        isMobile
                                            ? PickerPane.Sections
                                            : PickerPane.Chapters,
                                    );
                                }}
                                onGo={onGo}
                            />
                            <OutlineSections
                                activeId={isInSections ? activeId : null}
                                entry={picker.entry}
                                hereId={picker.hereSectionId}
                                isHidden={!isInSections}
                                onActivate={picker.chooseSection}
                                onBack={picker.showChapters}
                                onGo={onGo}
                                onToggle={picker.toggle}
                                open={picker.open}
                                rows={picker.rows}
                            />
                        </div>
                    )
                ) : (
                    <NoOutline status={status} />
                )}
                <WindowKeys
                    hints={[
                        ...(isEmpty
                            ? []
                            : [{ keys: ['↑', '↓'], label: t('move') }]),
                        ...(isEmpty || isSearching
                            ? []
                            : [{ keys: ['←', '→'], label: t('switchColumn') }]),
                        ...(isEmpty ? [] : [{ keys: ['↵'], label: t('open') }]),
                        {
                            keys: ['Esc'],
                            label: t(isSearching ? 'clearSearch' : 'close'),
                        },
                    ]}
                />
            </DialogContent>
        </Dialog>
    );
}

function NoOutline({ status }: Readonly<{ status: SnapshotStatus }>) {
    const t = useTranslations('dashboard.navigator');
    if (status === SnapshotStatus.Loading) {
        return (
            <SkeletonRows
                barClassName="h-10"
                className="min-h-0 flex-1 gap-3 p-5"
            />
        );
    }
    if (status !== SnapshotStatus.Ready) {
        return (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <SnapshotEmptyState status={status} />
            </div>
        );
    }
    return (
        <StateMessage
            className="min-h-0"
            description={t('noChaptersHint')}
            icon={<ListTreeIcon />}
            title={t('noChapters')}
        />
    );
}
