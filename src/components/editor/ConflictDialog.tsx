'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import type { Conflict } from '~/components/editor/EditorSession';
import type { RequestFailure } from '~/components/editor/requestFailure';

import { DiffView } from '~/components/editor/DiffView';
import { FailureMessage } from '~/components/editor/FailureMessage';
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
    readonly isBusy: boolean;
    readonly mine: string;
    readonly onKeepMine: () => void;
    readonly onTakeTheirs: () => void;
}

export function ConflictDialog({
    conflict,
    failure,
    isBusy,
    mine,
    onKeepMine,
    onTakeTheirs,
}: ConflictDialogProps) {
    const [compared, setCompared] = useState<Conflict | null>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const isComparing = conflict !== null && compared === conflict;
    const theirs = conflict?.current ?? null;
    const t = useTranslations('editor.conflict');
    const text = useTranslations(
        theirs === null ? 'editor.conflict.deleted' : 'editor.conflict.changed',
    );
    return (
        <Dialog open={conflict !== null}>
            <DialogContent
                className={
                    isComparing
                        ? 'flex h-[min(90svh,56rem)] flex-col sm:max-w-5xl'
                        : 'sm:max-w-lg'
                }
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
                    <DialogDescription>{text('description')}</DialogDescription>
                </DialogHeader>
                {isComparing && theirs !== null ? (
                    <DiffView
                        after={mine}
                        afterLabel={t('mine')}
                        before={theirs.text}
                        beforeLabel={t('saved')}
                        className="min-h-0 flex-1"
                    />
                ) : null}
                {failure && !isBusy ? (
                    <p className="text-sm text-destructive" role="alert">
                        {t('notSaved')} <FailureMessage failure={failure} />
                    </p>
                ) : null}
                <DialogFooter className="gap-2 sm:justify-between">
                    {theirs === null ? (
                        <span />
                    ) : (
                        <Button
                            onClick={() => {
                                setCompared(isComparing ? null : conflict);
                            }}
                            variant="ghost"
                        >
                            {t(isComparing ? 'hideDifferences' : 'compare')}
                        </Button>
                    )}
                    <span className="flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                            disabled={isBusy}
                            onClick={onTakeTheirs}
                            variant="outline"
                        >
                            {text('takeTheirs')}
                        </Button>
                        <Button disabled={isBusy} onClick={onKeepMine}>
                            {isBusy ? <Spinner /> : null}
                            {text('keepMine')}
                        </Button>
                    </span>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
