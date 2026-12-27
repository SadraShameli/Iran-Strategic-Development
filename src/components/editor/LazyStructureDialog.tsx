'use client';

import type { StructureDialogProps } from '~/components/editor/StructureDialog';
import { WaitingWindow } from '~/components/state/WaitingWindow';
import { useLazyPart } from '~/hooks/useLazyPart';
import { LazyPart, PartState } from '~/lib/request/LazyPart';

export const structureDialog = new LazyPart(async () => {
    const { StructureDialog } =
        await import('~/components/editor/StructureDialog');
    return StructureDialog;
});

export function LazyStructureDialog(props: StructureDialogProps) {
    const dialog = useLazyPart(structureDialog);
    if (dialog.state === PartState.Ready) {
        const { part: Shown } = dialog;
        return <Shown {...props} />;
    }
    return (
        <WaitingWindow
            hasFailed={dialog.state === PartState.Failed}
            onClose={props.onClose}
            onCloseAutoFocus={props.onCloseAutoFocus}
            part={structureDialog}
        />
    );
}
