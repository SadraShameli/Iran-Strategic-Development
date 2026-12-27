'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import {
    type EntryDialogProps,
    EntryField,
    EntryQuestion,
    EntryWindow,
    type NodeDialogProps,
    useEntryEdit,
} from '~/components/editor/EntryWindow';
import type { FrozenTarget } from '~/components/editor/frozenTarget';
import { KindChoice } from '~/components/editor/KindChoice';
import { standingPlace } from '~/components/editor/standingPlace';
import { TranslationFields } from '~/components/editor/TranslationFields';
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
import {
    givenTranslations,
    isSameTranslations,
    ownLabel,
    ownTitle,
    type Translations,
} from '~/lib/book/translations';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import { shownText } from '~/lib/i18n/shownBook';
import type { Translator } from '~/lib/i18n/Translator';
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
    const locale = useLocale();
    const [title, setTitle] = useState('');
    const [titles, setTitles] = useState<Translations>({});
    const [label, setLabel] = useState('');
    const [labels, setLabels] = useState<Translations>({});
    const [isWriting, setIsWriting] = useState(false);
    const [isAsked, setIsAsked] = useState(false);
    const titleRef = useRef<HTMLInputElement>(null);
    const labelRef = useRef<HTMLInputElement>(null);
    const isNote = kind === EntryKind.Note;
    const placement = placementIn(frozen, position);
    const names = {
        label: label.trim(),
        labels: givenTranslations(labels),
        title: title.trim(),
        titles: givenTranslations(titles),
    };
    const isTyped = Object.values(names).some(
        (name) => name !== undefined && name !== '',
    );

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
                    message: t('edits.added', {
                        title: shownText(names.title, names.titles, locale)
                            .text,
                    }),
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
            isTyped={isTyped}
            onSubmit={submit}
            submitLabel={t('entry.insert.submit')}
            title={t('entry.insert.title')}
        >
            {kinds.length > 1 ? (
                <KindChoice kind={kind} kinds={kinds} onChange={setKind} />
            ) : null}
            {isNote ? (
                <>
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
                    <TranslationFields
                        label={t('entry.translations.label')}
                        onChange={setLabels}
                        translations={labels}
                    />
                </>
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
            <TranslationFields
                hint={t('entry.translations.hint')}
                label={t('entry.translations.title')}
                onChange={setTitles}
                translations={titles}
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
            title={t('entry.remove.title', { name })}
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
    const [titles, setTitles] = useState(initial.titles);
    const [label, setLabel] = useState(initial.label ?? '');
    const [labels, setLabels] = useState(initial.labels);
    const titleRef = useRef<HTMLInputElement>(null);
    const labelRef = useRef<HTMLInputElement>(null);
    const hasLabel = initial.label !== null;
    const names = { label: label.trim(), title: title.trim() };
    const isRetitled = names.title !== initial.title;
    const hasNewTitles = !isSameTranslations(
        givenTranslations(titles),
        initial.titles,
    );
    const hasNewLabels = !isSameTranslations(
        givenTranslations(labels),
        initial.labels,
    );
    const isChanged =
        isRetitled ||
        hasNewTitles ||
        hasNewLabels ||
        (hasLabel && names.label !== initial.label);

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
                    ...(hasNewLabels && {
                        labels: givenTranslations(labels) ?? {},
                    }),
                    op: StructureOp.Rename,
                    ...(isRetitled && { title: names.title }),
                    ...(hasNewTitles && {
                        titles: givenTranslations(titles) ?? {},
                    }),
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
                <>
                    <EntryField
                        error={
                            names.label === '' ? t('entry.labelNeeded') : null
                        }
                        hint={t('entry.labelExample')}
                        label={t('entry.label')}
                        onValueChange={setLabel}
                        ref={labelRef}
                        value={label}
                    />
                    <TranslationFields
                        label={t('entry.translations.label')}
                        onChange={setLabels}
                        translations={labels}
                    />
                </>
            ) : null}
            <EntryField
                error={names.title === '' ? t('entry.titleNeeded') : null}
                label={t('entry.title')}
                onValueChange={setTitle}
                ref={titleRef}
                value={title}
            />
            <TranslationFields
                hint={t('entry.translations.hint')}
                label={t('entry.translations.title')}
                onChange={setTitles}
                translations={titles}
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
            title={t('entry.start.title', { name: titleOf(node) })}
        />
    );
}

function namesOf(node: BookNode): {
    readonly isWritten: boolean;
    readonly label: null | string;
    readonly labels: Translations;
    readonly title: string;
    readonly titles: Translations;
} {
    const entry = node.kind === EntryKind.Part ? node.part : leafEntry(node);
    const isNote = node.kind === EntryKind.Note;
    return {
        isWritten: 'planned' in entry && !entry.planned,
        label: isNote ? ownLabel(entry) : null,
        labels: isNote ? (entry.labels ?? {}) : {},
        title: ownTitle(entry),
        titles: entry.titles ?? {},
    };
}

function newEntry(
    kind: EntryKind,
    {
        label,
        labels,
        title,
        titles,
    }: Readonly<{
        label: string;
        labels: Translations | undefined;
        title: string;
        titles: Translations | undefined;
    }>,
    isWriting: boolean,
): NewEntry {
    switch (kind) {
        case EntryKind.Chapter: {
            return { kind, title, titles, write: isWriting };
        }
        case EntryKind.Note: {
            return { kind, label, labels, title, titles, write: isWriting };
        }
        case EntryKind.Part: {
            return { kind, title, titles };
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
