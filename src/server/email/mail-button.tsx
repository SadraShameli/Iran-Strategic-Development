import type { ReactNode } from 'react';
import { Button } from 'react-email';

import { theme } from './theme.tsx';

export function MailButton({
    children,
    className = theme.looks.button,
    href,
}: {
    readonly children: ReactNode;
    readonly className?: string;
    readonly href: string;
}) {
    return (
        <Button className={className} href={href}>
            {children}
        </Button>
    );
}
