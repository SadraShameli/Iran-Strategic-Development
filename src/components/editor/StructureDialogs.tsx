'use client';

import { createContext, type ReactNode, use, useMemo, useState } from 'react';

import {
    type FrozenTarget,
    InsertEntryDialog,
    RemoveEntryDialog,
    RenameEntryDialog,
} from '~/components/editor/EntryDialogs';
import { useSnapshot } from '~/hooks/useSnapshot';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { identityOf } from '~/lib/book/editing/entryIdentity';
import {
    type EntryRef,
    type Placement,
} from '~/lib/book/editing/structureEdits';
import { EntryKind } from '~/lib/book/snapshot';

export enum StructureDialogKind {
    Insert = 'insert',
    Remove = 'remove',
    Rename = 'rename',
}

export type StructureDialogRequest =
    | {
          readonly consequence: string;
          readonly entry: EntryRef;
          readonly frozen: FrozenTarget;
          readonly kind: StructureDialogKind.Remove;
          readonly name: string;
      }
    | {
          readonly entry: EntryRef;
          readonly frozen: FrozenTarget;
          readonly kind: StructureDialogKind.Rename;
          readonly label: null | string;
          readonly title: string;
          readonly writesHeading: boolean;
      }
    | {
          readonly frozen: FrozenTarget;
          readonly kind: StructureDialogKind.Insert;
          readonly kinds: readonly EntryKind[];
          readonly placement: Placement;
          readonly where: string;
      };

type OpenDialog = (request: StructureDialogRequest) => void;

const StructureDialogsContext = createContext<null | OpenDialog>(null);

export function StructureDialogsProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [request, setRequest] = useState<null | StructureDialogRequest>(null);
    const { snapshot } = useSnapshot();
    const present = useMemo(
        () =>
            new Set(
                snapshot
                    ? everyNode(bookStructure(snapshot)).map((node) =>
                          identityOf(node),
                      )
                    : [],
            ),
        [snapshot],
    );
    const identity = request?.frozen.identity ?? null;
    const isGone = identity !== null && !present.has(identity);
    const close = () => {
        setRequest(null);
    };
    return (
        <StructureDialogsContext value={setRequest}>
            {children}
            {request ? dialogFor(request, isGone, close) : null}
        </StructureDialogsContext>
    );
}

export function useStructureDialogs(): OpenDialog {
    const open = use(StructureDialogsContext);
    if (!open) {
        throw new Error(
            'useStructureDialogs must be used inside StructureDialogsProvider',
        );
    }
    return open;
}

function dialogFor(
    request: StructureDialogRequest,
    isGone: boolean,
    onClose: () => void,
): ReactNode {
    switch (request.kind) {
        case StructureDialogKind.Insert: {
            return (
                <InsertEntryDialog
                    frozen={request.frozen}
                    isGone={isGone}
                    kinds={request.kinds}
                    onClose={onClose}
                    placement={request.placement}
                    where={request.where}
                />
            );
        }
        case StructureDialogKind.Remove: {
            return (
                <RemoveEntryDialog
                    consequence={request.consequence}
                    entry={request.entry}
                    frozen={request.frozen}
                    isGone={isGone}
                    name={request.name}
                    onClose={onClose}
                />
            );
        }
        case StructureDialogKind.Rename: {
            return (
                <RenameEntryDialog
                    entry={request.entry}
                    frozen={request.frozen}
                    isGone={isGone}
                    label={request.label}
                    onClose={onClose}
                    title={request.title}
                    writesHeading={request.writesHeading}
                />
            );
        }
    }
}

function everyNode(nodes: readonly BookNode[]): BookNode[] {
    return nodes.flatMap((node) =>
        node.kind === EntryKind.Part ? [node, ...node.children] : [node],
    );
}
