'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { BookText } from '~/components/book/BookText';
import { MarkedText } from '~/components/book/MarkedText';
import {
    type EntryDialogProps,
    EntryField,
    EntryWindow,
    type NodeDialogProps,
    useEntryEdit,
} from '~/components/editor/EntryWindow';
import { KindChoice } from '~/components/editor/KindChoice';
import { standingPlace } from '~/components/editor/standingPlace';
import { Label } from '~/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import { useBookEdits } from '~/hooks/useBookEdits';
import type { BookNode } from '~/lib/book/editing/bookStructure';
import { fileIdentity } from '~/lib/book/editing/entryIdentity';
import {
    expectationOf,
    PlacementPosition,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import { refOf } from '~/lib/book/editing/structurePlacement';
import {
    type BookPlaces,
    type EntryPlace,
    nameOf,
    titleOf,
} from '~/lib/book/editing/structurePlaces';
import { EntryKind } from '~/lib/book/snapshot';

export interface LooseEntry {
    readonly file: string;
    readonly noteLabel: null | string;
    readonly title: string;
}

export interface PutBackDialogProps extends EntryDialogProps {
    readonly text: LooseEntry;
}

const OUTSIDE = 'outside';
const FIRST = 'first';
const TEXT_KINDS = [EntryKind.Chapter, EntryKind.Note] as const;

export function MoveEntryDialog({ node, ...dialog }: NodeDialogProps) {
    const { places } = dialog.frozen;
    const edits = useBookEdits();
    const edit = useEntryEdit(dialog.onClose);
    const t = useTranslations('editor');
    const current = places.placeOf(node);
    const [chosen, setChosen] = useState<EntryPlace | null>(null);
    const [isAsked, setIsAsked] = useState(false);
    const place = chosen ?? current;
    const gone = goneField(places, place, node);
    const isSame = place.part === current.part && place.after === current.after;

    const submit = () => {
        setIsAsked(true);
        if (isSame || gone !== null) return;
        void edit.send(() =>
            edits.change(
                {
                    entry: refOf(node),
                    op: StructureOp.Move,
                    placement: places.placementOf(place, node),
                },
                dialog.frozen,
                {
                    entry: places.keyOf(node),
                    message: t('edits.moved', { name: titleOf(node) }),
                    place: standingPlace(
                        places.nameOf(place, node),
                        node.kind,
                        t,
                    ),
                },
            ),
        );
    };

    return (
        <EntryWindow
            {...dialog}
            description={t('entry.move.description')}
            edit={edit}
            isTyped={false}
            onSubmit={submit}
            submitLabel={t('entry.move.submit')}
            title={t('entry.move.title', { name: nameOf(node) })}
        >
            <PlaceFields
                error={isAsked && isSame ? t('place.same') : null}
                gone={gone}
                kind={node.kind}
                moving={node}
                onChange={setChosen}
                place={place}
                places={places}
            />
        </EntryWindow>
    );
}

export function PutBackDialog({ text, ...dialog }: PutBackDialogProps) {
    const { places } = dialog.frozen;
    const edits = useBookEdits();
    const edit = useEntryEdit(dialog.onClose);
    const t = useTranslations('editor');
    const [kind, setKind] = useState<(typeof TEXT_KINDS)[number]>(
        text.noteLabel === null ? EntryKind.Chapter : EntryKind.Note,
    );
    const [label, setLabel] = useState(text.noteLabel ?? '');
    const [isAsked, setIsAsked] = useState(false);
    const [chosen, setChosen] = useState<EntryPlace | null>(null);
    const wanted = chosen ?? places.endOf(null);
    const place =
        kind === EntryKind.Note && wanted.part !== null
            ? places.endOf(null)
            : wanted;
    const gone = goneField(places, place, null);
    const isNote = kind === EntryKind.Note;

    const submit = () => {
        setIsAsked(true);
        if (gone !== null || (isNote && label.trim() === '')) return;
        const placement = places.placementOf(place);
        const target =
            placement.position === PlacementPosition.End
                ? places.find(place.part)
                : (places.find(place.after) ?? places.siblings(place)[0]);
        void edit.send(() =>
            edits.change(
                {
                    entry: {
                        file: text.file,
                        kind,
                        ...(isNote && { label: label.trim() }),
                    },
                    op: StructureOp.PutBack,
                    placement,
                },
                {
                    expect: target ? expectationOf(target) : {},
                    manifestSha: dialog.frozen.manifestSha,
                },
                {
                    entry: fileIdentity(text.file),
                    message: t('edits.putBack', { title: text.title }),
                    place: standingPlace(places.nameOf(place), kind, t),
                },
            ),
        );
    };

    return (
        <EntryWindow
            {...dialog}
            description={t('entry.putBack.description')}
            edit={edit}
            isTyped={isNote && label.trim() !== (text.noteLabel ?? '')}
            onSubmit={submit}
            submitLabel={t('entry.putBack.submit')}
            title={t('entry.putBack.title', { name: text.title })}
        >
            <KindChoice kind={kind} kinds={TEXT_KINDS} onChange={setKind} />
            {isNote ? (
                <EntryField
                    error={
                        isAsked && label.trim() === ''
                            ? t('entry.labelNeeded')
                            : null
                    }
                    hint={t('entry.labelExample')}
                    label={t('entry.label')}
                    onValueChange={setLabel}
                    value={label}
                />
            ) : null}
            <PlaceFields
                error={null}
                gone={gone}
                kind={kind}
                moving={null}
                onChange={setChosen}
                place={place}
                places={places}
            />
        </EntryWindow>
    );
}

function goneField(
    places: BookPlaces,
    place: EntryPlace,
    moving: BookNode | null,
): keyof EntryPlace | null {
    if (place.part !== null && places.find(place.part) === null) return 'part';
    const isThere =
        place.after === null ||
        places
            .siblings(place, moving)
            .some((node) => places.keyOf(node) === place.after);
    return isThere ? null : 'after';
}

function PlaceError({
    id,
    text,
}: Readonly<{ id: string; text: null | string }>) {
    return text === null ? null : (
        <p className="text-xs text-destructive" id={id} role="alert">
            {text}
        </p>
    );
}

function PlaceFields({
    error,
    gone,
    kind,
    moving,
    onChange,
    place,
    places,
}: Readonly<{
    error: null | string;
    gone: keyof EntryPlace | null;
    kind: EntryKind;
    moving: BookNode | null;
    onChange: (place: EntryPlace) => void;
    place: EntryPlace;
    places: BookPlaces;
}>) {
    const t = useTranslations('editor.place');
    const id = useId();
    const parts = places.structure.filter(
        (node) => node.kind === EntryKind.Part,
    );
    const partError = gone === 'part' ? t('gone') : null;
    const afterError = gone === 'after' ? t('gone') : error;
    return (
        <>
            {kind === EntryKind.Chapter ? (
                <div className="flex flex-col gap-2">
                    <Label htmlFor={`${id}-part`}>{t('part')}</Label>
                    <Select
                        onValueChange={(value) => {
                            if (value === '') return;
                            onChange(
                                places.endOf(
                                    value === OUTSIDE ? null : value,
                                    moving,
                                ),
                            );
                        }}
                        value={
                            partError === null ? (place.part ?? OUTSIDE) : ''
                        }
                    >
                        <SelectTrigger
                            aria-describedby={
                                partError === null
                                    ? undefined
                                    : `${id}-part-error`
                            }
                            aria-invalid={partError !== null}
                            className="w-full"
                            id={`${id}-part`}
                            isWrapping
                        >
                            <SelectValue placeholder={t('chooseAgain')} />
                        </SelectTrigger>
                        <SelectContent
                            className="w-(--radix-select-trigger-width)"
                            position="popper"
                        >
                            <SelectItem value={OUTSIDE}>
                                {t('outside')}
                            </SelectItem>
                            {parts.map((part) => (
                                <SelectItem
                                    key={places.keyOf(part)}
                                    value={places.keyOf(part)}
                                >
                                    <BookText text={nameOf(part)} />
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <PlaceError id={`${id}-part-error`} text={partError} />
                </div>
            ) : null}
            {partError === null ? (
                <div className="flex flex-col gap-2">
                    <Label htmlFor={`${id}-after`}>{t('position')}</Label>
                    <Select
                        onValueChange={(value) => {
                            if (value === '') return;
                            onChange({
                                after: value === FIRST ? null : value,
                                part: place.part,
                            });
                        }}
                        value={gone === 'after' ? '' : (place.after ?? FIRST)}
                    >
                        <SelectTrigger
                            aria-describedby={
                                afterError === null
                                    ? undefined
                                    : `${id}-after-error`
                            }
                            aria-invalid={afterError !== null}
                            className="w-full"
                            id={`${id}-after`}
                            isWrapping
                        >
                            <SelectValue placeholder={t('chooseAgain')} />
                        </SelectTrigger>
                        <SelectContent
                            className="w-(--radix-select-trigger-width)"
                            position="popper"
                        >
                            <SelectItem value={FIRST}>{t('first')}</SelectItem>
                            {places.siblings(place, moving).map((node) => (
                                <SelectItem
                                    key={places.keyOf(node)}
                                    value={places.keyOf(node)}
                                >
                                    <MarkedText
                                        text={t('after', {
                                            name: nameOf(node),
                                        })}
                                    />
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <PlaceError id={`${id}-after-error`} text={afterError} />
                </div>
            ) : null}
        </>
    );
}
