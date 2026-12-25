'use client';

import type { ReactNode } from 'react';

import { SearchXIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StateMessage } from '~/components/state/StateMessage';

export interface NothingFoundProps {
    readonly action?: ReactNode;
    readonly hint?: string;
}

export function NothingFound({ action, hint }: NothingFoundProps) {
    const t = useTranslations('table');
    return (
        <StateMessage
            action={action}
            className="p-8"
            description={hint ?? t('noMatchesHint')}
            icon={<SearchXIcon />}
            role="status"
            title={t('noMatches')}
        />
    );
}
