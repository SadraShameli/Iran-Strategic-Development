'use client';

import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useEditing } from '~/components/editor/EditingProvider';
import { EVERY_KIND } from '~/components/editor/entryKinds';
import {
    StructureDialogKind,
    useStructureDialogs,
} from '~/components/editor/StructureDialogs';
import { Button } from '~/components/ui/button';
import { REBUILD_FIRST, useBookEdits } from '~/hooks/useBookEdits';
import { PlacementPosition } from '~/lib/book/editing/structureEdits';

export function AddEntryButton() {
    const { isEnabled } = useEditing();
    const edits = useBookEdits();
    const openDialog = useStructureDialogs();
    const t = useTranslations('editor');
    if (!isEnabled) return null;
    const { manifestSha } = edits;
    return (
        <Button
            disabled={!edits.isReady}
            onClick={() => {
                if (manifestSha === null) return;
                openDialog({
                    frozen: {
                        expectation: null,
                        identity: null,
                        manifestSha,
                    },
                    kind: StructureDialogKind.Insert,
                    kinds: EVERY_KIND,
                    placement: { position: PlacementPosition.End },
                    where: t('addEntry.atEndOfBook'),
                });
            }}
            size="sm"
            title={edits.isReady ? undefined : t(REBUILD_FIRST)}
            variant="outline"
        >
            <PlusIcon />
            {t('addEntry.action')}
        </Button>
    );
}
