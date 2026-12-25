import type { ComponentProps, ReactNode } from 'react';

import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';

export interface StateMessageProps extends Omit<
    ComponentProps<typeof Empty>,
    'children' | 'title'
> {
    readonly action?: ReactNode;
    readonly children?: ReactNode;
    readonly description?: ReactNode;
    readonly icon: ReactNode;
    readonly title: ReactNode;
}

export function StateMessage({
    action,
    children,
    description,
    icon,
    title,
    ...props
}: StateMessageProps) {
    return (
        <Empty {...props}>
            <EmptyHeader>
                <EmptyMedia variant="icon">{icon}</EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                {description ? (
                    <EmptyDescription>{description}</EmptyDescription>
                ) : null}
                {children}
            </EmptyHeader>
            {action ? (
                <EmptyContent className="flex-row flex-wrap justify-center gap-2">
                    {action}
                </EmptyContent>
            ) : null}
        </Empty>
    );
}
