'use client';

import {
    createContext,
    type ReactNode,
    use,
    useCallback,
    useMemo,
    useState,
} from 'react';

import type { LooseEntry } from '~/components/editor/PlaceDialogs';
import type { PlacementPosition } from '~/lib/book/editing/structureEdits';
import type { EntryKind } from '~/lib/book/snapshot';

import { freeze, type FrozenTarget } from '~/components/editor/frozenTarget';
import {
    LazyStructureDialog,
    structureDialog,
} from '~/components/editor/LazyStructureDialog';
import { useBookEdits } from '~/hooks/useBookEdits';
import { useIdleLoad } from '~/hooks/useLazyPart';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { BookPlaces } from '~/lib/book/editing/structurePlaces';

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
    useIdleLoad(structureDialog);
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
            {request ? (
                <LazyStructureDialog
                    frozen={request.frozen}
                    isGone={identity !== null && node === null}
                    onAddAtEnd={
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
                              }
                    }
                    onClose={() => {
                        setRequest(null);
                    }}
                    onCloseAutoFocus={restore}
                    onGoOn={
                        isNewer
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
                            : null
                    }
                    request={request}
                />
            ) : null}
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
