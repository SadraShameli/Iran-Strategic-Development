'use client';

import {
    createContext,
    type ReactNode,
    use,
    useCallback,
    useMemo,
    useState,
} from 'react';

import type { EntryDialogProps } from '~/components/editor/EntryWindow';

import {
    InsertEntryDialog,
    RemoveEntryDialog,
    RenameEntryDialog,
    StartWritingDialog,
} from '~/components/editor/EntryDialogs';
import { freeze, type FrozenTarget } from '~/components/editor/frozenTarget';
import {
    type LooseEntry,
    MoveEntryDialog,
    PutBackDialog,
} from '~/components/editor/PlaceDialogs';
import { useBookEdits } from '~/hooks/useBookEdits';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { type PlacementPosition } from '~/lib/book/editing/structureEdits';
import { BookPlaces } from '~/lib/book/editing/structurePlaces';
import { type EntryKind } from '~/lib/book/snapshot';

export enum StructureDialogKind {
    Insert = 'insert',
    Move = 'move',
    PutBack = 'put-back',
    Remove = 'remove',
    Rename = 'rename',
    Start = 'start',
}

export type StructureDialogRequest = {
    readonly frozen: FrozenTarget;
} & (
    | {
          readonly kind: StructureDialogKind.Insert;
          readonly kinds: readonly EntryKind[];
          readonly position: PlacementPosition;
      }
    | {
          readonly kind: StructureDialogKind.PutBack;
          readonly text: LooseEntry;
      }
    | {
          readonly kind:
              | StructureDialogKind.Move
              | StructureDialogKind.Remove
              | StructureDialogKind.Rename
              | StructureDialogKind.Start;
      }
);

type OpenDialog = (request: StructureDialogRequest, opener?: Element) => void;

const StructureDialogsContext = createContext<null | OpenDialog>(null);

export function StructureDialogsProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [request, setRequest] = useState<null | StructureDialogRequest>(null);
    const { snapshot } = useSnapshot();
    const { manifestSha } = useBookEdits();
    const { remember, restore } = useReturnFocus();
    const places = useMemo(
        () => new BookPlaces(snapshot ? bookStructure(snapshot) : []),
        [snapshot],
    );
    const open = useCallback<OpenDialog>(
        (next, opener) => {
            remember(opener);
            setRequest(next);
        },
        [remember],
    );
    const identity = request?.frozen.identity ?? null;
    const node = places.find(identity);
    const isNewer =
        manifestSha !== null && manifestSha !== request?.frozen.manifestSha;
    return (
        <StructureDialogsContext value={open}>
            {children}
            {request
                ? dialogFor(request, {
                      frozen: request.frozen,
                      isGone: identity !== null && node === null,
                      onAddAtEnd:
                          manifestSha === null
                              ? null
                              : () => {
                                    setRequest({
                                        ...request,
                                        frozen: freeze(
                                            null,
                                            places.structure,
                                            manifestSha,
                                        ),
                                    });
                                },
                      onClose: () => {
                          setRequest(null);
                      },
                      onCloseAutoFocus: restore,
                      onGoOn: isNewer
                          ? () => {
                                setRequest({
                                    ...request,
                                    frozen: freeze(
                                        node,
                                        places.structure,
                                        manifestSha,
                                    ),
                                });
                            }
                          : null,
                  })
                : null}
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
    {
        onAddAtEnd,
        ...dialog
    }: EntryDialogProps & { readonly onAddAtEnd: (() => void) | null },
): ReactNode {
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
