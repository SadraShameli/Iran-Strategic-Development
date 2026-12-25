import type { ReactNode } from 'react';

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';

export function ChartCard({
    children,
    description,
    legend,
    title,
}: Readonly<{
    children: ReactNode;
    description: string;
    legend?: ReactNode;
    title: string;
}>) {
    return (
        <Card className="min-w-0 @4xl/main:row-span-2 @4xl/main:grid @4xl/main:grid-rows-subgrid">
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <CardTitle>{title}</CardTitle>
                    {legend}
                </div>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
                <ol aria-label={title} className="flex flex-col">
                    {children}
                </ol>
            </CardContent>
        </Card>
    );
}
