'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ReactNode,
    type RefObject,
    type SyntheticEvent,
    useId,
    useRef,
    useState,
} from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import type { FrozenTarget } from '~/components/editor/frozenTarget';
import { FailureMessage } from '~/components/failure/FailureMessage';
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
import { useUnsavedWork } from '~/hooks/unsavedWork';
import { type EditProblem, EditProblemKind } from '~/hooks/useBookEdits';
import type { BookNode } from '~/lib/book/editing/bookStructure';
import { reloadPage } from '~/lib/request/reloadPage';
import { failureOf } from '~/lib/request/requestFailure';

export interface EntryDialogProps extends Required<PlaceState>, WindowProps {
    readonly frozen: FrozenTarget;
}

export interface EntryEdit {
    readonly forget: () => void;
    readonly isBusy: boolean;
    readonly problem: EditProblem | null;
    readonly send: (run: () => Promise<EditProblem | null>) => Promise<void>;
}

export interface EntryFieldProps extends Pick<
    ComponentProps<'input'>,
    'ref' | 'value'
> {
    readonly error: null | string;
    readonly hint?: string;
    readonly label: string;
    readonly onValueChange: (value: string) => void;
}

export interface NodeDialogProps extends EntryDialogProps {
    readonly node: BookNode;
}

interface EntryQuestionProps extends PlaceState, WindowProps {
    readonly children?: ReactNode;
    readonly description: string;
    readonly edit: EntryEdit;
    readonly onAnswer: () => void;
    readonly submitLabel: string;
    readonly title: string;
    readonly variant?: ComponentProps<typeof Button>['variant'];
}

interface EntryWindowProps extends PlaceState, WindowProps {
    readonly children: ReactNode;
    readonly description: string;
    readonly edit: EntryEdit;
    readonly firstField?: RefObject<HTMLInputElement | null>;
    readonly goneAction?: ReactNode;
    readonly isTyped: boolean;
    readonly onSubmit: () => void;
    readonly submitLabel: string;
    readonly title: string;
}

interface PlaceState {
    readonly isGone?: boolean;
    readonly onGoOn?: (() => void) | null;
}

interface WindowProps {
    readonly onClose: () => void;
    readonly onCloseAutoFocus: (event: Event) => void;
}

const FOOTER = '[data-slot="dialog-footer"]';

export function EntryField({
    error,
    hint,
    label,
    onValueChange,
    ref,
    value,
}: EntryFieldProps) {
    const id = useId();
    const hasNote = error !== null || hint !== undefined;
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                aria-describedby={hasNote ? `${id}-note` : undefined}
                aria-invalid={error !== null}
                className="text-start font-persian"
                dir="rtl"
                id={id}
                lang="fa"
                onChange={(event) => {
                    onValueChange(event.target.value);
                }}
                ref={ref}
                value={value}
            />
            {hasNote ? (
                <p
                    className={
                        error === null
                            ? 'text-xs text-muted-foreground'
                            : 'text-xs text-destructive'
                    }
                    id={`${id}-note`}
                >
                    <MarkedText text={error ?? hint} />
                </p>
            ) : null}
        </div>
    );
}

export function EntryQuestion({
    children,
    description,
    edit,
    isGone = false,
    onAnswer,
    onClose,
    onCloseAutoFocus,
    onGoOn,
    submitLabel,
    title,
    variant,
}: EntryQuestionProps) {
    const t = useTranslations('editor.entry');
    return (
        <AlertDialog
            onOpenChange={(isOpen) => {
                if (!isOpen && !edit.isBusy) onClose();
            }}
            open
        >
            <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        <MarkedText text={title} />
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        <MarkedText text={description} />
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {children}
                <EntryNotice edit={edit} isGone={isGone} onGoOn={onGoOn} />
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={edit.isBusy}>
                        {t('cancel')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        disabled={isStopped(edit, isGone)}
                        onClick={(event) => {
                            event.preventDefault();
                            onAnswer();
                        }}
                        variant={variant}
                    >
                        {edit.isBusy ? <Spinner /> : null}
                        {submitLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export function EntryWindow({
    children,
    description,
    edit,
    firstField,
    goneAction,
    isGone = false,
    isTyped,
    onClose,
    onCloseAutoFocus,
    onGoOn,
    onSubmit,
    submitLabel,
    title,
}: EntryWindowProps) {
    const t = useTranslations('editor.entry');
    const [isAsking, setIsAsking] = useState(false);
    const lastField = useRef<HTMLElement | null>(null);
    useUnsavedWork(() => isTyped);
    const leave = () => {
        if (edit.isBusy) return;
        if (isTyped) setIsAsking(true);
        else onClose();
    };
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen) leave();
            }}
            open
        >
            <DialogContent
                onCloseAutoFocus={onCloseAutoFocus}
                onOpenAutoFocus={(event) => {
                    if (!firstField?.current) return;
                    event.preventDefault();
                    firstField.current.focus();
                }}
            >
                <form
                    className="flex min-w-0 flex-col gap-4"
                    onFocus={({ target }) => {
                        if (target.closest(FOOTER) === null) {
                            lastField.current = target;
                        }
                    }}
                    onSubmit={(event: SyntheticEvent) => {
                        event.preventDefault();
                        if (!isStopped(edit, isGone)) onSubmit();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>
                            <MarkedText text={title} />
                        </DialogTitle>
                        <DialogDescription>
                            <MarkedText text={description} />
                        </DialogDescription>
                    </DialogHeader>
                    {children}
                    <EntryNotice
                        edit={edit}
                        goneAction={goneAction}
                        isGone={isGone}
                        onGoOn={onGoOn}
                    />
                    <DialogFooter>
                        <Button
                            disabled={edit.isBusy}
                            onClick={leave}
                            type="button"
                            variant="outline"
                        >
                            {t('cancel')}
                        </Button>
                        <Button
                            disabled={isStopped(edit, isGone)}
                            type="submit"
                        >
                            {edit.isBusy ? <Spinner /> : null}
                            {submitLabel}
                        </Button>
                    </DialogFooter>
                </form>
                <AlertDialog onOpenChange={setIsAsking} open={isAsking}>
                    <AlertDialogContent
                        onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            lastField.current?.focus();
                        }}
                    >
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t('typed.title')}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('typed.description')}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>
                                {t('typed.keep')}
                            </AlertDialogCancel>
                            <AlertDialogAction
                                onClick={onClose}
                                variant="destructive"
                            >
                                {t('typed.submit')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </DialogContent>
        </Dialog>
    );
}

export function useEntryEdit(
    onClose: () => void,
    known: () => EditProblem | null = () => null,
): EntryEdit {
    const [isBusy, setIsBusy] = useState(false);
    const [problem, setProblem] = useState(known);
    return {
        forget: () => {
            setProblem(null);
        },
        isBusy,
        problem,
        send: async (run) => {
            setIsBusy(true);
            setProblem(null);
            const found = await run();
            setIsBusy(false);
            setProblem(found);
            if (found === null) onClose();
        },
    };
}

function EntryNotice({
    edit: { forget, problem },
    goneAction,
    isGone,
    onGoOn,
}: Readonly<{
    edit: EntryEdit;
    goneAction?: ReactNode;
    isGone: boolean;
    onGoOn: (() => void) | null | undefined;
}>) {
    const t = useTranslations('editor');
    if (!isGone && problem === null) return null;
    const isOutdated = !isGone && problem?.kind === EditProblemKind.Outdated;
    const canGoOn = onGoOn !== undefined;
    return (
        <Alert variant={isOutdated && canGoOn ? 'default' : 'destructive'}>
            <CircleAlertIcon />
            <AlertDescription className="flex flex-col items-start gap-3">
                <span>
                    {isGone ? (
                        t('entry.gone')
                    ) : problem === null ? null : isOutdated && canGoOn ? (
                        t('entry.outdated')
                    ) : problem.kind === EditProblemKind.Failed ? (
                        <FailureMessage failure={failureOf(problem.error)} />
                    ) : (
                        problem.text
                    )}
                </span>
                {isGone ? goneAction : null}
                {isOutdated && !canGoOn ? (
                    <Button
                        onClick={reloadPage}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {t('edits.reload')}
                    </Button>
                ) : null}
                {isOutdated && canGoOn ? (
                    <Button
                        disabled={onGoOn === null}
                        onClick={() => {
                            forget();
                            onGoOn?.();
                        }}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {onGoOn === null ? <Spinner /> : null}
                        {t(onGoOn === null ? 'entry.waiting' : 'entry.goOn')}
                    </Button>
                ) : null}
            </AlertDescription>
        </Alert>
    );
}

function isStopped({ isBusy, problem }: EntryEdit, isGone: boolean): boolean {
    return isBusy || isGone || problem?.kind === EditProblemKind.Outdated;
}
