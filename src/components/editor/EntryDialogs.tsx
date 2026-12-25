'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import type { FrozenTarget } from '~/components/editor/frozenTarget';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { Translator } from '~/lib/i18n/Translator';

import { Persian } from '~/components/book/Persian';
import {
    type EntryDialogProps,
    EntryField,
    EntryQuestion,
    EntryWindow,
    type NodeDialogProps,
    useEntryEdit,
} from '~/components/editor/EntryWindow';
import { KindChoice } from '~/components/editor/KindChoice';
import { standingPlace } from '~/components/editor/standingPlace';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import { Switch } from '~/components/ui/switch';
import { useBookEdits } from '~/hooks/useBookEdits';
import { type BookNode, leafEntry } from '~/lib/book/editing/bookStructure';
import {
    partIdentity,
    plannedIdentity,
} from '~/lib/book/editing/entryIdentity';
import {
    type NewEntry,
    type Placement,
    PlacementPosition,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import { refOf } from '~/lib/book/editing/structurePlacement';
import { nameOf, titleOf } from '~/lib/book/editing/structurePlaces';
import { EntryKind } from '~/lib/book/snapshot';
import { useFormat } from '~/lib/i18n/useFormat';

export interface InsertEntryDialogProps extends EntryDialogProps {
    readonly kinds: readonly EntryKind[];
    readonly onAddAtEnd: (() => void) | null;
    readonly position: PlacementPosition;
}

export function InsertEntryDialog({
    kinds,
    onAddAtEnd,
    position,
    ...dialog
}: InsertEntryDialogProps) {
    const { frozen, onClose } = dialog;
    const edits = useBookEdits();
    const edit = useEntryEdit(onClose);
    const t = useTranslations('editor');
    const [kind, setKind] = useState(kinds[0] ?? EntryKind.Chapter);
    const [title, setTitle] = useState('');
    const [label, setLabel] = useState('');
    const [isWriting, setIsWriting] = useState(false);
    const [isAsked, setIsAsked] = useState(false);
    const titleRef = useRef<HTMLInputElement>(null);
    const labelRef = useRef<HTMLInputElement>(null);
    const isNote = kind === EntryKind.Note;
    const placement = placementIn(frozen, position);
    const names = { label: label.trim(), title: title.trim() };

    const submit = () => {
        setIsAsked(true);
        if (isNote && names.label === '') {
            labelRef.current?.focus();
            return;
        }
        if (names.title === '') {
            titleRef.current?.focus();
            return;
        }
        const place = frozen.places.at(placement);
        const identity =
            kind === EntryKind.Part
                ? partIdentity(names.title)
                : plannedIdentity(kind, names.title);
        void edit.send(() =>
            edits.change(
                {
                    entry: newEntry(kind, names, isWriting),
                    op: StructureOp.Insert,
                    placement,
                },
                frozen,
                {
                    entry: frozen.places.newKey(identity, place),
                    isOpened: true,
                    message: t('edits.added', { title: names.title }),
                    place: standingPlace(frozen.places.nameOf(place), kind, t),
                },
            ),
        );
    };

    return (
        <EntryWindow
            {...dialog}
            description={whereText(frozen, position, t)}
            edit={edit}
            firstField={titleRef}
            goneAction={
                onAddAtEnd ? (
                    <Button
                        onClick={onAddAtEnd}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {t('entry.insert.addAtEnd')}
                    </Button>
                ) : null
            }
            isTyped={names.title !== '' || names.label !== ''}
            onSubmit={submit}
            submitLabel={t('entry.insert.submit')}
            title={t('entry.insert.title')}
        >
            {kinds.length > 1 ? (
                <KindChoice kind={kind} kinds={kinds} onChange={setKind} />
            ) : null}
            {isNote ? (
                <EntryField
                    error={
                        isAsked && names.label === ''
                            ? t('entry.labelNeeded')
                            : null
                    }
                    hint={t('entry.labelExample')}
                    label={t('entry.label')}
                    onValueChange={setLabel}
                    ref={labelRef}
                    value={label}
                />
            ) : null}
            <EntryField
                error={
                    isAsked && names.title === ''
                        ? t('entry.titleNeeded')
                        : null
                }
                label={t('entry.title')}
                onValueChange={setTitle}
                ref={titleRef}
                value={title}
            />
            {kind === EntryKind.Part ? null : (
                <Label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
                    <span className="flex flex-col items-start gap-0.5">
                        {t('entry.insert.write')}
                        <span className="text-xs/relaxed font-normal text-muted-foreground">
                            {t('entry.insert.writeHint')}
                        </span>
                    </span>
                    <Switch
                        checked={isWriting}
                        onCheckedChange={setIsWriting}
                    />
                </Label>
            )}
        </EntryWindow>
    );
}

export function RemoveEntryDialog({ node, ...dialog }: NodeDialogProps) {
    const edits = useBookEdits();
    const edit = useEntryEdit(dialog.onClose);
    const format = useFormat();
    const t = useTranslations('editor');
    const name = nameOf(node);
    return (
        <EntryQuestion
            {...dialog}
            description={removalText(node, t, format)}
            edit={edit}
            onAnswer={() => {
                void edit.send(() =>
                    edits.change(
                        { entry: refOf(node), op: StructureOp.Remove },
                        dialog.frozen,
                        {
                            entry: null,
                            message: t('edits.removed', { name }),
                        },
                    ),
                );
            }}
            submitLabel={t('entry.remove.submit')}
            title={t.rich('entry.remove.title', {
                entry: (entryName) => <Persian>{entryName}</Persian>,
                name,
            })}
            variant="destructive"
        />
    );
}

export function RenameEntryDialog({ node, ...dialog }: NodeDialogProps) {
    const { file } = dialog.frozen.expect;
    const edits = useBookEdits();
    const edit = useEntryEdit(dialog.onClose, () =>
        file === undefined ? null : edits.unsavedProblem(file),
    );
    const t = useTranslations('editor');
    const initial = namesOf(node);
    const [title, setTitle] = useState(initial.title);
    const [label, setLabel] = useState(initial.label ?? '');
    const titleRef = useRef<HTMLInputElement>(null);
    const labelRef = useRef<HTMLInputElement>(null);
    const hasLabel = initial.label !== null;
    const names = { label: label.trim(), title: title.trim() };
    const isRetitled = names.title !== initial.title;
    const isChanged = isRetitled || (hasLabel && names.label !== initial.label);

    const submit = () => {
        if (hasLabel && names.label === '') {
            labelRef.current?.focus();
            return;
        }
        if (names.title === '') {
            titleRef.current?.focus();
            return;
        }
        if (!isChanged) {
            dialog.onClose();
            return;
        }
        void edit.send(() =>
            edits.change(
                {
                    entry: refOf(node),
                    ...(hasLabel && { label: names.label }),
                    op: StructureOp.Rename,
                    ...(isRetitled && { title: names.title }),
                },
                dialog.frozen,
                { entry: null, message: t('edits.renamed') },
            ),
        );
    };

    return (
        <EntryWindow
            {...dialog}
            description={t(
                initial.isWritten
                    ? 'entry.rename.writesHeading'
                    : 'entry.rename.writesManifest',
            )}
            edit={edit}
            firstField={hasLabel ? labelRef : titleRef}
            isTyped={isChanged}
            onSubmit={submit}
            submitLabel={t('entry.rename.submit')}
            title={t('entry.rename.title')}
        >
            {hasLabel ? (
                <EntryField
                    error={names.label === '' ? t('entry.labelNeeded') : null}
                    hint={t('entry.labelExample')}
                    label={t('entry.label')}
                    onValueChange={setLabel}
                    ref={labelRef}
                    value={label}
                />
            ) : null}
            <EntryField
                error={names.title === '' ? t('entry.titleNeeded') : null}
                label={t('entry.title')}
                onValueChange={setTitle}
                ref={titleRef}
                value={title}
            />
        </EntryWindow>
    );
}

export function StartWritingDialog({ node, ...dialog }: NodeDialogProps) {
    const edits = useBookEdits();
    const edit = useEntryEdit(dialog.onClose);
    const t = useTranslations('editor');
    return (
        <EntryQuestion
            {...dialog}
            description={t('entry.start.description')}
            edit={edit}
            onAnswer={() => {
                void edit.send(() =>
                    edits.startWriting(refOf(node), dialog.frozen),
                );
            }}
            submitLabel={t('menu.startWriting')}
            title={t.rich('entry.start.title', {
                entry: (entryName) => <Persian>{entryName}</Persian>,
                name: titleOf(node),
            })}
        />
    );
}

function namesOf(node: BookNode): {
    readonly isWritten: boolean;
    readonly label: null | string;
    readonly title: string;
} {
    if (node.kind === EntryKind.Part) {
        return { isWritten: false, label: null, title: node.part.title };
    }
    const { label, planned, title } = leafEntry(node);
    return {
        isWritten: !planned,
        label: node.kind === EntryKind.Note ? label : null,
        title,
    };
}

function newEntry(
    kind: EntryKind,
    { label, title }: Readonly<{ label: string; title: string }>,
    isWriting: boolean,
): NewEntry {
    switch (kind) {
        case EntryKind.Chapter: {
            return { kind, title, write: isWriting };
        }
        case EntryKind.Note: {
            return { kind, label, title, write: isWriting };
        }
        case EntryKind.Part: {
            return { kind, title };
        }
    }
}

function placementIn(
    { node }: FrozenTarget,
    position: PlacementPosition,
): Placement {
    if (node === null) return { position: PlacementPosition.End };
    const target = refOf(node);
    return position === PlacementPosition.End
        ? { part: target.number, position }
        : { position, target };
}

function removalText(
    node: BookNode,
    t: Translator<'editor'>,
    format: LocaleFormat,
): string {
    const undo = t('edits.undo');
    if (node.kind !== EntryKind.Part) {
        return leafEntry(node).planned
            ? t('menu.removes.planned', { undo })
            : t('menu.removes.written');
    }
    const count = node.children.length;
    const planned = node.children.filter(
        (child) => leafEntry(child).planned,
    ).length;
    return t('menu.removes.part', {
        chapters: format.count(count),
        count,
        planned,
        plannedChapters: format.count(planned),
        undo,
        written: count - planned,
    });
}

function whereText(
    { node }: FrozenTarget,
    position: PlacementPosition,
    t: Translator<'editor'>,
): string {
    if (node === null) return t('addEntry.atEndOfBook');
    const name = nameOf(node);
    switch (position) {
        case PlacementPosition.After: {
            return t('menu.where.after', { name });
        }
        case PlacementPosition.Before: {
            return t('menu.where.before', { name });
        }
        case PlacementPosition.End: {
            return t('menu.where.endOfPart', { name });
        }
    }
}
