'use client';

import { RotateCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { use, useState } from 'react';

import { useEditing } from '~/components/editor/EditingProvider';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { toast } from '~/components/ui/toast';
import { useFailureToast } from '~/hooks/useFailureToast';
import { BuildState } from '~/lib/book/snapshot';

export function RebuildButton() {
    const t = useTranslations('overview.rebuild');
    const showFailure = useFailureToast();
    const snapshots = use(SnapshotContext);
    const { api } = useEditing();
    const [isBuilding, setIsBuilding] = useState(false);

    const rebuild = async () => {
        setIsBuilding(true);
        try {
            const { diagnostics, state } = await api.build();
            await snapshots?.reload();
            if (state === BuildState.Failed) {
                toast.error(
                    t(
                        diagnostics.length === 0
                            ? 'failedWithoutReason'
                            : 'failed',
                    ),
                );
            } else {
                toast.success(t('built'));
            }
        } catch (error) {
            showFailure(error);
        } finally {
            setIsBuilding(false);
        }
    };

    return (
        <Button
            disabled={isBuilding}
            onClick={() => {
                void rebuild();
            }}
            size="sm"
            variant="outline"
        >
            {isBuilding ? <Spinner className="size-3.5" /> : <RotateCwIcon />}
            {t('label')}
        </Button>
    );
}
