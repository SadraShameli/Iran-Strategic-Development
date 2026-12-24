'use client';

import { RotateCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import { useEditing } from '~/components/editor/EditingProvider';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { useFailureToast } from '~/hooks/useFailureToast';
import { BuildState } from '~/lib/book/snapshot';

export function RebuildButton() {
    const t = useTranslations('overview.rebuild');
    const showFailure = useFailureToast();
    const { api, isEnabled } = useEditing();
    const [isBuilding, setIsBuilding] = useState(false);
    if (!isEnabled) return null;

    const rebuild = async () => {
        setIsBuilding(true);
        try {
            const { state } = await api.build();
            if (state === BuildState.Failed) {
                toast.error(t('failed'));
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
            {isBuilding ? <Spinner /> : <RotateCwIcon />}
            {t('label')}
        </Button>
    );
}
