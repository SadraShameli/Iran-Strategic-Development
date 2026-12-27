'use client';

import type { EntryDialogProps } from '~/components/editor/EntryWindow';

import {
    InsertEntryDialog,
    RemoveEntryDialog,
    RenameEntryDialog,
    StartWritingDialog,
} from '~/components/editor/EntryDialogs';
import {
    MoveEntryDialog,
    PutBackDialog,
} from '~/components/editor/PlaceDialogs';
import {
    StructureDialogKind,
    type StructureDialogRequest,
} from '~/components/editor/StructureDialogs';

export interface StructureDialogProps extends EntryDialogProps {
    readonly onAddAtEnd: (() => void) | null;
    readonly request: StructureDialogRequest;
}

export function StructureDialog({
    onAddAtEnd,
    request,
    ...dialog
}: StructureDialogProps) {
    if (request.kind === StructureDialogKind.Insert) {
        return (
            <InsertEntryDialog
                {...dialog}
                kinds={request.kinds}
                onAddAtEnd={onAddAtEnd}
                position={request.position}
            />
        );
    }
    if (request.kind === StructureDialogKind.PutBack) {
        return <PutBackDialog {...dialog} text={request.text} />;
    }
    const { node } = request.frozen;
    if (node === null) return null;
    switch (request.kind) {
        case StructureDialogKind.Move: {
            return <MoveEntryDialog {...dialog} node={node} />;
        }
        case StructureDialogKind.Remove: {
            return <RemoveEntryDialog {...dialog} node={node} />;
        }
        case StructureDialogKind.Rename: {
            return <RenameEntryDialog {...dialog} node={node} />;
        }
        case StructureDialogKind.Start: {
            return <StartWritingDialog {...dialog} node={node} />;
        }
    }
}
