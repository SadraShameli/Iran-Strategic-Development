import {
    BookDashedIcon,
    LogInIcon,
    type LucideIcon,
    UnplugIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { MessageKey } from '~/lib/i18n/Translator';

import { LoginLink } from '~/components/access/LoginLink';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';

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

export function SnapshotEmptyState({
    status,
}: Readonly<{ status: SnapshotStatus }>) {
    const t = useTranslations('snapshot.empty');
    const { hint, icon: Icon, title } = EXPLANATIONS.get(status) ?? MISSING;
    return (
        <Empty className="m-4 border border-dashed lg:m-6">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Icon />
                </EmptyMedia>
                <EmptyTitle>{t(title)}</EmptyTitle>
                <EmptyDescription>{t(hint)}</EmptyDescription>
            </EmptyHeader>
            {status === SnapshotStatus.SignedOut ? (
                <EmptyContent>
                    <LoginLink />
                </EmptyContent>
            ) : null}
        </Empty>
    );
}
