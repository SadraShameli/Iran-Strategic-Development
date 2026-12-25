'use client';

import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EVERY_KIND } from '~/components/editor/entryKinds';
import { freeze } from '~/components/editor/frozenTarget';
import {
    StructureDialogKind,
    useStructureDialogs,
} from '~/components/editor/StructureDialogs';
import { Button } from '~/components/ui/button';
import { ReasonTooltip } from '~/components/ui/tooltip';
import { useBookEdits } from '~/hooks/useBookEdits';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { PlacementPosition } from '~/lib/book/editing/structureEdits';

export function AddEntryButton() {
    const edits = useBookEdits();
    const { snapshot } = useSnapshot();
    const openDialog = useStructureDialogs();
    const t = useTranslations('editor');
    const { manifestSha } = edits;
    return (
        <ReasonTooltip reason={edits.isReady ? null : edits.waiting}>
            <Button
                disabled={!edits.isReady}
                onClick={({ currentTarget }) => {
                    if (manifestSha === null) return;
                    openDialog(
                        {
                            frozen: freeze(
                                null,
                                snapshot ? bookStructure(snapshot) : [],
                                manifestSha,
                            ),
                            kind: StructureDialogKind.Insert,
                            kinds: EVERY_KIND,
                            position: PlacementPosition.End,
                        },
                        currentTarget,
                    );
                }}
                variant="outline"
            >
                <PlusIcon />
                {t('addEntry.action')}
            </Button>
        </ReasonTooltip>
    );
}
