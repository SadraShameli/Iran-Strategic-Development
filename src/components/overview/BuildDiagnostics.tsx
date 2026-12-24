'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';

import { ProblemLocation } from '~/components/overview/ProblemLocation';
import { RebuildButton } from '~/components/overview/RebuildButton';
import { SEVERITY_ORDER, SeverityIcon } from '~/components/overview/severity';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from '~/components/ui/item';
import { type BuildInfo } from '~/lib/book/snapshot';
import { diagnosticText } from '~/lib/i18n/findingText';

export function BuildDiagnostics({ build }: Readonly<{ build: BuildInfo }>) {
    const t = useTranslations('overview.diagnostics');
    const tChecks = useTranslations('checks');
    const diagnostics = build.diagnostics.toSorted(
        (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
    );

    return (
        <Card
            className="scroll-mt-20"
            data-state={build.state}
            id="build"
            size="sm"
        >
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <CircleAlertIcon
                        aria-hidden
                        className="size-4 text-destructive"
                    />
                    {t('failed')}
                </CardTitle>
                <CardDescription>
                    {t('failedDetail')}
                    {diagnostics.length === 0 ? null : ` ${t('reasons')}`}
                </CardDescription>
                <CardAction>
                    <RebuildButton />
                </CardAction>
            </CardHeader>
            {diagnostics.length === 0 ? null : (
                <CardContent>
                    <ItemGroup className="rounded-lg border">
                        {diagnostics.map((diagnostic, index) => (
                            <Fragment
                                key={`${String(index)}-${diagnostic.message}`}
                            >
                                {index > 0 ? <ItemSeparator /> : null}
                                <Item
                                    className="items-start gap-3 rounded-none px-3 py-2.5"
                                    data-severity={diagnostic.severity}
                                    role="listitem"
                                    size="sm"
                                >
                                    <ItemMedia>
                                        <SeverityIcon
                                            severity={diagnostic.severity}
                                        />
                                    </ItemMedia>
                                    <ItemContent className="min-w-0 gap-0.5">
                                        {diagnostic.file ? (
                                            <ItemDescription className="flex min-w-0">
                                                <ProblemLocation
                                                    column={diagnostic.column}
                                                    file={diagnostic.file}
                                                    line={diagnostic.line}
                                                />
                                            </ItemDescription>
                                        ) : null}
                                        <ItemTitle
                                            className="w-fit max-w-full font-normal wrap-break-word"
                                            dir={
                                                diagnostic.detail
                                                    ? undefined
                                                    : 'ltr'
                                            }
                                        >
                                            {diagnosticText(
                                                diagnostic,
                                                tChecks,
                                            )}
                                        </ItemTitle>
                                    </ItemContent>
                                </Item>
                            </Fragment>
                        ))}
                    </ItemGroup>
                </CardContent>
            )}
        </Card>
    );
}
