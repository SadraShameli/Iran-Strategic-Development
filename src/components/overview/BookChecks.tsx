'use client';

import { CircleCheckIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { FindingsTable } from '~/components/overview/FindingsTable';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import { type SnapshotCheck } from '~/lib/book/snapshot';

export function BookChecks({
    checks,
}: Readonly<{ checks: readonly SnapshotCheck[] }>) {
    const t = useTranslations('checks');
    return (
        <Card
            className="scroll-mt-20 overflow-hidden has-data-[slot=data-table]:gap-3 has-data-[slot=data-table]:pb-0"
            id="checks"
            size="sm"
        >
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    {checks.length === 0 ? (
                        <CircleCheckIcon
                            aria-hidden
                            className="size-4 text-success"
                        />
                    ) : (
                        <TriangleAlertIcon
                            aria-hidden
                            className="size-4 text-warning"
                        />
                    )}
                    {t('book.title')}
                </CardTitle>
                <CardDescription>
                    {checks.length === 0
                        ? t('book.clean')
                        : t('book.description')}
                </CardDescription>
            </CardHeader>
            {checks.length === 0 ? null : (
                <CardContent className="px-0">
                    <FindingsTable findings={checks} />
                </CardContent>
            )}
        </Card>
    );
}
