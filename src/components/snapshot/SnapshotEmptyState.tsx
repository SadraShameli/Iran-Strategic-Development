'use client';

import type { ReactNode } from 'react';

import {
    BookDashedIcon,
    LogInIcon,
    type LucideIcon,
    RefreshCwIcon,
    UnplugIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { use, useState } from 'react';

import type { MessageKey } from '~/lib/i18n/Translator';

import { LoginLink } from '~/components/access/LoginLink';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { StateMessage } from '~/components/state/StateMessage';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';

interface Explanation {
    readonly hint: MessageKey<'snapshot.empty'>;
    readonly icon: LucideIcon;
    readonly title: MessageKey<'snapshot.empty'>;
}

const MISSING: Explanation = {
    hint: 'missingHint',
    icon: BookDashedIcon,
    title: 'missing',
};

const EXPLANATIONS: ReadonlyMap<SnapshotStatus, Explanation> = new Map([
    [
        SnapshotStatus.SignedOut,
        { hint: 'signedOutHint', icon: LogInIcon, title: 'signedOut' },
    ],
    [
        SnapshotStatus.Unreachable,
        { hint: 'unreachableHint', icon: UnplugIcon, title: 'unreachable' },
    ],
]);

const ACTIONS: ReadonlyMap<SnapshotStatus, ReactNode> = new Map([
    [
        SnapshotStatus.SignedOut,
        <LoginLink key="login" size="default" variant="default" />,
    ],
    [SnapshotStatus.Unreachable, <TryAgain key="retry" />],
]);

export function SnapshotEmptyState({
    status,
}: Readonly<{ status: SnapshotStatus }>) {
    const t = useTranslations('snapshot.empty');
    const { hint, icon: Icon, title } = EXPLANATIONS.get(status) ?? MISSING;
    return (
        <StateMessage
            action={ACTIONS.get(status)}
            description={t(hint)}
            icon={
                <Icon
                    className={
                        status === SnapshotStatus.SignedOut
                            ? 'rtl:rotate-180'
                            : undefined
                    }
                />
            }
            title={t(title)}
        />
    );
}

function TryAgain() {
    const t = useTranslations('common.problem');
    const client = use(SnapshotContext);
    const [isTrying, setIsTrying] = useState(false);
    if (client === null) return null;

    const tryAgain = async () => {
        setIsTrying(true);
        await client.reload();
        setIsTrying(false);
    };

    return (
        <Button
            onClick={() => {
                void tryAgain();
            }}
            variant="outline"
        >
            {isTrying ? <Spinner /> : <RefreshCwIcon />}
            {t('retry')}
        </Button>
    );
}
