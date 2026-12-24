import type { ReactNode } from 'react';

import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';

export function ProblemPage({
    action,
    hint,
    title,
}: Readonly<{ action: ReactNode; hint: string; title: string }>) {
    return (
        <main className="grid min-h-svh place-items-center p-6">
            <Empty>
                <EmptyHeader>
                    <EmptyTitle>
                        <h1>{title}</h1>
                    </EmptyTitle>
                    <EmptyDescription>{hint}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>{action}</EmptyContent>
            </Empty>
        </main>
    );
}
