'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import { FailureDetails } from '~/components/failure/FailureDetails';
import { ProblemLocation } from '~/components/overview/ProblemLocation';
import { RebuildButton } from '~/components/overview/RebuildButton';
import { SEVERITY_ORDER, SeverityLabel } from '~/components/overview/severity';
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
    ItemSeparator,
    ItemTitle,
} from '~/components/ui/item';
import { MANIFEST_CODE } from '~/lib/book/checks/bookCheckCodes';
import { Severity } from '~/lib/book/checks/Check';
import { contentPathOf } from '~/lib/book/editing/contentPath';
import type { BuildInfo, Diagnostic } from '~/lib/book/snapshot';
import { findingText } from '~/lib/i18n/findingText';
import type { PlacedBook } from '~/lib/i18n/placeText';

export function BuildDiagnostics({
    book,
    build,
    hasVersion,
}: Readonly<{ book: PlacedBook; build: BuildInfo; hasVersion: boolean }>) {
    const t = useTranslations('overview.diagnostics');
    const diagnostics = build.diagnostics.toSorted(
        (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
    );

    return (
        <Card className="scroll-mt-20" data-state={build.state} id="build">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 @max-md/card-header:col-span-full">
                    <CircleAlertIcon
                        aria-hidden
                        className="size-4 shrink-0 text-destructive"
                    />
                    {t('failed')}
                </CardTitle>
                <CardDescription className="@max-md/card-header:col-span-full">
                    {t(hasVersion ? 'failedDetail' : 'failedFirst')}
                    {diagnostics.length === 0 ? null : ` ${t('reasons')}`}
                </CardDescription>
                <CardAction className="@max-md/card-header:col-start-1 @max-md/card-header:row-span-1 @max-md/card-header:row-start-3 @max-md/card-header:justify-self-start">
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
                                <Problem book={book} diagnostic={diagnostic} />
                            </Fragment>
                        ))}
                    </ItemGroup>
                </CardContent>
            )}
        </Card>
    );
}

function Problem({
    book,
    diagnostic,
}: Readonly<{ book: PlacedBook; diagnostic: Diagnostic }>) {
    const t = useTranslations('overview.diagnostics');
    const tChecks = useTranslations('checks');
    const tFailure = useTranslations('common.failure');
    const { column, detail, file, line, message, severity } = diagnostic;
    const isInText = file !== undefined && contentPathOf(file) !== null;
    const isError = severity === Severity.Error;
    return (
        <Item
            className="items-start gap-3 rounded-none px-3 py-2.5"
            data-severity={severity}
            role="listitem"
            size="sm"
        >
            <ItemContent className="min-w-0 gap-0.5">
                <ItemDescription className="flex min-w-0 flex-wrap items-center gap-x-3">
                    <SeverityLabel severity={severity} />
                    {isInText ? (
                        <ProblemLocation book={book} place={{ file, line }} />
                    ) : null}
                </ItemDescription>
                <ItemTitle className="w-auto font-normal wrap-break-word">
                    {detail ? (
                        <MarkedText
                            text={findingText(
                                { code: MANIFEST_CODE, detail, message },
                                tChecks,
                                book,
                            )}
                        />
                    ) : isInText ? (
                        t(isError ? 'textFault' : 'textRemark')
                    ) : (
                        t(isError ? 'unplacedFault' : 'unplacedRemark')
                    )}
                </ItemTitle>
                {detail ? null : (
                    <FailureDetails
                        detail={[
                            [file, line, column]
                                .filter((part) => part !== undefined)
                                .join(':'),
                            message,
                        ]
                            .filter((part) => part !== '')
                            .join(' ')}
                        label={tFailure('details')}
                    />
                )}
            </ItemContent>
        </Item>
    );
}
