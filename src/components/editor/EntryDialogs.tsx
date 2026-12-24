'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type SyntheticEvent, useId, useState } from 'react';

import type { MessageKey } from '~/lib/i18n/Translator';

import { Persian } from '~/components/book/Persian';
import { Alert, AlertDescription } from '~/components/ui/alert';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';
import { Switch } from '~/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { type EditGuard, useBookEdits } from '~/hooks/useBookEdits';
import {
    type EntryRef,
    type Expectation,
    type NewEntry,
    type Placement,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import { EntryKind } from '~/lib/book/snapshot';

export interface FrozenTarget {
    readonly expectation: Expectation | null;
    readonly identity: null | string;
    readonly manifestSha: string;
}

export interface InsertEntryDialogProps extends DialogBase {
    readonly kinds: readonly EntryKind[];
    readonly placement: Placement;
    readonly where: string;
}

export interface RemoveEntryDialogProps extends DialogBase {
    readonly consequence: string;
    readonly entry: EntryRef;
    readonly name: string;
}

export interface RenameEntryDialogProps extends DialogBase {
    readonly entry: EntryRef;
    readonly label: null | string;
    readonly title: string;
    readonly writesHeading: boolean;
}

interface DialogBase {
    readonly frozen: FrozenTarget;
    readonly isGone: boolean;
    readonly onClose: () => void;
}

const KIND_LABELS = {
    [EntryKind.Chapter]: 'entry.kinds.chapter',
    [EntryKind.Note]: 'entry.kinds.note',
    [EntryKind.Part]: 'entry.kinds.part',
} as const satisfies Record<EntryKind, MessageKey<'editor'>>;

const PERSIAN_INPUT = 'font-persian text-start';
const KIND_VALUES = new Set<string>(Object.values(EntryKind));

export function InsertEntryDialog({
    frozen,
    isGone,
    kinds,
    onClose,
    placement,
    where,
}: InsertEntryDialogProps) {
    const edits = useBookEdits();
    const t = useTranslations('editor');
    const id = useId();
    const [kind, setKind] = useState(kinds[0] ?? EntryKind.Chapter);
    const [title, setTitle] = useState('');
    const [label, setLabel] = useState('');
    const [isWriting, setIsWriting] = useState(false);
    const [isBusy, setIsBusy] = useState(false);
    const isNote = kind === EntryKind.Note;
    const isReady =
        !isGone && title.trim() !== '' && (!isNote || label.trim() !== '');

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        if (!isReady) return;
        setIsBusy(true);
        const isDone = await edits.change(
            {
                entry: newEntry(kind, title.trim(), label.trim(), isWriting),
                op: StructureOp.Insert,
                placement,
            },
            guardOf(frozen),
            t('edits.added', { title: title.trim() }),
        );
        setIsBusy(false);
        if (isDone) onClose();
    };

    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
            open
        >
            <DialogContent className="sm:max-w-md">
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        void submit(event);
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t('entry.insert.title')}</DialogTitle>
                        <DialogDescription>{where}</DialogDescription>
                    </DialogHeader>
                    {isGone ? <GoneNotice /> : null}
                    {kinds.length > 1 ? (
                        <ToggleGroup
                            aria-label={t('entry.kind')}
                            className="w-full"
                            onValueChange={(value) => {
                                if (
                                    isEntryKind(value) &&
                                    kinds.includes(value)
                                ) {
                                    setKind(value);
                                }
                            }}
                            type="single"
                            value={kind}
                            variant="outline"
                        >
                            {kinds.map((option) => (
                                <ToggleGroupItem
                                    aria-label={t(KIND_LABELS[option])}
                                    className="flex-1 dark:data-[state=on]:bg-accent"
                                    key={option}
                                    value={option}
                                >
                                    {t(KIND_LABELS[option])}
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    ) : null}
                    {isNote ? (
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={`${id}-label`}>
                                {t('entry.label')}
                            </Label>
                            <Input
                                className={PERSIAN_INPUT}
                                dir="rtl"
                                id={`${id}-label`}
                                lang="fa"
                                onChange={(event) => {
                                    setLabel(event.target.value);
                                }}
                                placeholder={t('entry.labelExample')}
                                value={label}
                            />
                        </div>
                    ) : null}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-title`}>
                            {t('entry.title')}
                        </Label>
                        <Input
                            className={PERSIAN_INPUT}
                            dir="rtl"
                            id={`${id}-title`}
                            lang="fa"
                            onChange={(event) => {
                                setTitle(event.target.value);
                            }}
                            value={title}
                        />
                    </div>
                    {kind === EntryKind.Part ? null : (
                        <div className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
                            <Label
                                className="flex flex-col items-start gap-0.5"
                                htmlFor={`${id}-write`}
                            >
                                {t('entry.insert.createFile')}
                                <span className="text-xs font-normal text-muted-foreground">
                                    {t('entry.insert.createFileHint')}
                                </span>
                            </Label>
                            <Switch
                                checked={isWriting}
                                id={`${id}-write`}
                                onCheckedChange={setIsWriting}
                            />
                        </div>
                    )}
                    <DialogFooter>
                        <Button
                            onClick={onClose}
                            type="button"
                            variant="outline"
                        >
                            {t('entry.cancel')}
                        </Button>
                        <Button disabled={!isReady || isBusy} type="submit">
                            {isBusy ? <Spinner /> : null}
                            {t('entry.insert.submit')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function RemoveEntryDialog({
    consequence,
    entry,
    frozen,
    isGone,
    name,
    onClose,
}: RemoveEntryDialogProps) {
    const edits = useBookEdits();
    const t = useTranslations('editor');
    const [isBusy, setIsBusy] = useState(false);

    const remove = async () => {
        setIsBusy(true);
        const isDone = await edits.change(
            { entry, op: StructureOp.Remove },
            guardOf(frozen),
            t('edits.removed', { name }),
        );
        setIsBusy(false);
        if (isDone) onClose();
    };

    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
            open
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t.rich('entry.remove.title', {
                            entry: (entryName) => (
                                <Persian>{entryName}</Persian>
                            ),
                            name,
                        })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {consequence}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {isGone ? <GoneNotice /> : null}
                <AlertDialogFooter>
                    <AlertDialogCancel>{t('entry.cancel')}</AlertDialogCancel>
                    <AlertDialogAction
                        className="bg-destructive text-white hover:bg-destructive/90"
                        disabled={isBusy || isGone}
                        onClick={(event) => {
                            event.preventDefault();
                            void remove();
                        }}
                    >
                        {t('entry.remove.submit')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export function RenameEntryDialog({
    entry,
    frozen,
    isGone,
    label: initialLabel,
    onClose,
    title: initialTitle,
    writesHeading,
}: RenameEntryDialogProps) {
    const edits = useBookEdits();
    const t = useTranslations('editor');
    const id = useId();
    const [title, setTitle] = useState(initialTitle);
    const [label, setLabel] = useState(initialLabel ?? '');
    const [isBusy, setIsBusy] = useState(false);
    const hasLabel = initialLabel !== null;
    const isReady =
        !isGone && title.trim() !== '' && (!hasLabel || label.trim() !== '');

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        if (!isReady) return;
        setIsBusy(true);
        const isDone = await edits.change(
            {
                entry,
                ...(hasLabel && { label: label.trim() }),
                op: StructureOp.Rename,
                title: title.trim(),
            },
            guardOf(frozen),
            t('edits.renamed'),
        );
        setIsBusy(false);
        if (isDone) onClose();
    };

    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
            open
        >
            <DialogContent className="sm:max-w-md">
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        void submit(event);
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t('entry.rename.title')}</DialogTitle>
                        <DialogDescription>
                            {t(
                                writesHeading
                                    ? 'entry.rename.writesHeading'
                                    : 'entry.rename.writesManifest',
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    {isGone ? <GoneNotice /> : null}
                    {hasLabel ? (
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={`${id}-label`}>
                                {t('entry.label')}
                            </Label>
                            <Input
                                className={PERSIAN_INPUT}
                                dir="rtl"
                                id={`${id}-label`}
                                lang="fa"
                                onChange={(event) => {
                                    setLabel(event.target.value);
                                }}
                                value={label}
                            />
                        </div>
                    ) : null}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-title`}>
                            {t('entry.title')}
                        </Label>
                        <Input
                            className={PERSIAN_INPUT}
                            dir="rtl"
                            id={`${id}-title`}
                            lang="fa"
                            onChange={(event) => {
                                setTitle(event.target.value);
                            }}
                            value={title}
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            onClick={onClose}
                            type="button"
                            variant="outline"
                        >
                            {t('entry.cancel')}
                        </Button>
                        <Button disabled={!isReady || isBusy} type="submit">
                            {isBusy ? <Spinner /> : null}
                            {t('entry.rename.submit')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function GoneNotice() {
    const t = useTranslations('editor');
    return (
        <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{t('entry.gone')}</AlertDescription>
        </Alert>
    );
}

function guardOf(frozen: FrozenTarget): EditGuard {
    return { expectation: frozen.expectation, manifestSha: frozen.manifestSha };
}

function isEntryKind(value: string): value is EntryKind {
    return KIND_VALUES.has(value);
}

function newEntry(
    kind: EntryKind,
    title: string,
    label: string,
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
