import { cn } from 'cn';
import { CircleAlertIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Severity } from '~/lib/book/checks/Check';
import { SEVERITY_NAME } from '~/lib/i18n/findingText';

export const SEVERITY_ORDER: Readonly<Record<Severity, number>> = {
    [Severity.Error]: 0,
    [Severity.Info]: 2,
    [Severity.Warning]: 1,
};

const SEVERITY_ICON = {
    [Severity.Error]: CircleAlertIcon,
    [Severity.Info]: InfoIcon,
    [Severity.Warning]: TriangleAlertIcon,
} as const;

const SEVERITY_TONE: Readonly<Record<Severity, string>> = {
    [Severity.Error]: 'text-destructive',
    [Severity.Info]: 'text-muted-foreground',
    [Severity.Warning]: 'text-warning',
};

export function SeverityIcon({ severity }: Readonly<{ severity: Severity }>) {
    const t = useTranslations('checks');
    const Icon = SEVERITY_ICON[severity];
    return (
        <Icon
            aria-label={t(SEVERITY_NAME[severity])}
            className={cn('size-4', SEVERITY_TONE[severity])}
        />
    );
}

export function SeverityLabel({ severity }: Readonly<{ severity: Severity }>) {
    const t = useTranslations('checks');
    const Icon = SEVERITY_ICON[severity];
    return (
        <span className="inline-flex items-center gap-1.5">
            <Icon
                aria-hidden
                className={cn('size-4 shrink-0', SEVERITY_TONE[severity])}
            />
            {t(SEVERITY_NAME[severity])}
        </span>
    );
}

export function worstOf(
    first: Severity,
    ...others: readonly Severity[]
): Severity {
    let worst = first;
    for (const severity of others) {
        if (SEVERITY_ORDER[severity] < SEVERITY_ORDER[worst]) worst = severity;
    }
    return worst;
}
