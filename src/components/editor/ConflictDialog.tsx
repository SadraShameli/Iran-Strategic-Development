'use client';

import { ArrowLeftIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, useId, useRef, useState } from 'react';

import type { Conflict } from '~/components/editor/EditorSession';
import type { RequestFailure } from '~/lib/request/requestFailure';

import { DiffView } from '~/components/editor/DiffView';
import { FailureMessage } from '~/components/failure/FailureMessage';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { Spinner } from '~/components/ui/spinner';

export interface ConflictDialogProps {
    readonly conflict: Conflict | null;
    readonly failure: null | RequestFailure;
    readonly isBookOrder?: boolean;
    readonly isBusy: boolean;
    readonly mine: string;
    readonly onBack: () => void;
    readonly onClosed: () => void;
    readonly onKeepMine: () => void;
    readonly onTakeTheirs: () => void;
}

interface ChoiceProps {
    readonly isBusy?: boolean;
    readonly isDisabled: boolean;
    readonly label: string;
    readonly meaning: string;
    readonly onChoose: () => void;
    readonly variant?: ComponentProps<typeof Button>['variant'];
}

export function ConflictDialog({
    conflict,
    failure,
    isBookOrder,
    isBusy,
    mine,
    onBack,
    onClosed,
    onKeepMine,
    onTakeTheirs,
}: ConflictDialogProps) {
    const [compared, setCompared] = useState<Conflict | null>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const [shown, setShown] = useState(conflict);
    if (conflict !== null && conflict !== shown) setShown(conflict);
    const isComparing = shown !== null && compared === shown;
    const theirs = shown?.current ?? null;
    const t = useTranslations('editor.conflict');
    const text = useTranslations(
        theirs === null ? 'editor.conflict.deleted' : 'editor.conflict.changed',
    );
    const compare = (isOpening: boolean) => {
        setCompared(isOpening ? shown : null);
        titleRef.current?.focus();
    };
    const problem =
        failure && !isBusy ? (
            <p className="text-sm text-destructive" role="alert">
                {t('notSaved')} <FailureMessage failure={failure} />
            </p>
        ) : null;
    return (
        <Dialog
            onOpenChange={(isOpen) => {
                if (!isOpen && !isBusy) onBack();
            }}
            open={conflict !== null}
        >
            <DialogContent
                className={
                    isComparing
                        ? 'flex h-[min(100dvh-2rem,56rem)] flex-col gap-3 sm:max-w-5xl'
                        : undefined
                }
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    onClosed();
                }}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    titleRef.current?.focus();
                }}
                showCloseButton={false}
            >
                <DialogHeader>
                    <DialogTitle
                        className="outline-none"
                        ref={titleRef}
                        tabIndex={-1}
                    >
                        {text('title')}
                    </DialogTitle>
                    <DialogDescription
                        className={isComparing ? 'sr-only' : undefined}
                    >
                        {text('description')}
                    </DialogDescription>
                </DialogHeader>
                {isComparing && theirs !== null ? (
                    <>
                        <Button
                            className="self-start"
                            onClick={() => {
                                compare(false);
                            }}
                            size="sm"
                            variant="ghost"
                        >
                            <ArrowLeftIcon className="rtl:rotate-180" />
                            {t('hideDifferences')}
                        </Button>
                        <DiffView
                            after={mine}
                            afterLabel={t('mine')}
                            before={theirs.text}
                            beforeLabel={t('saved')}
                            className="min-h-0 flex-1"
                            isBookOrder={isBookOrder}
                        />
                        {problem}
                        <DialogFooter className="mt-0 grid grid-cols-2 sm:flex">
                            <Button
                                className="h-auto min-h-9 whitespace-normal"
                                disabled={isBusy}
                                onClick={onTakeTheirs}
                                variant="outline"
                            >
                                {text('takeTheirs')}
                            </Button>
                            <Button
                                className="h-auto min-h-9 whitespace-normal"
                                disabled={isBusy}
                                onClick={onKeepMine}
                            >
                                {isBusy ? <Spinner /> : null}
                                {text('keepMine')}
                            </Button>
                        </DialogFooter>
                    </>
                ) : (
                    <>
                        {problem}
                        <div className="flex flex-col gap-4">
                            <Choice
                                isBusy={isBusy}
                                isDisabled={isBusy}
                                label={text('keepMine')}
                                meaning={text('keepMineMeaning')}
                                onChoose={onKeepMine}
                                variant="default"
                            />
                            <Choice
                                isDisabled={isBusy}
                                label={text('takeTheirs')}
                                meaning={text('takeTheirsMeaning')}
                                onChoose={onTakeTheirs}
                            />
                            {theirs === null ? null : (
                                <Choice
                                    isDisabled={isBusy}
                                    label={t('compare')}
                                    meaning={t('compareMeaning')}
                                    onChoose={() => {
                                        compare(true);
                                    }}
                                />
                            )}
                            <Choice
                                isDisabled={isBusy}
                                label={t('back')}
                                meaning={t('backMeaning')}
                                onChoose={onBack}
                            />
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

function Choice({
    isBusy = false,
    isDisabled,
    label,
    meaning,
    onChoose,
    variant = 'outline',
}: ChoiceProps) {
    const id = useId();
    return (
        <div className="flex flex-col gap-1">
            <Button
                aria-describedby={id}
                className="h-auto min-h-9 w-full whitespace-normal"
                disabled={isDisabled}
                onClick={onChoose}
                variant={variant}
            >
                {isBusy ? <Spinner /> : null}
                {label}
            </Button>
            <p className="text-xs/relaxed text-muted-foreground" id={id}>
                {meaning}
            </p>
        </div>
    );
}
