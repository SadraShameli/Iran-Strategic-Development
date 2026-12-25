'use client';

import type { ReactNode } from 'react';

import { ArrowLeftIcon } from 'lucide-react';

import { Button } from '~/components/ui/button';
import { Link } from '~/lib/i18n/navigation';

export interface BackLink {
    readonly href: string;
    readonly label: string;
}

export function BackButton({ back }: Readonly<{ back: BackLink }>) {
    return (
        <Button asChild size="sm" variant="outline">
            <Link href={back.href}>
                <ArrowLeftIcon className="rtl:rotate-180" />
                {back.label}
            </Link>
        </Button>
    );
}

export function ReaderBar({
    back,
    children,
}: Readonly<{ back: BackLink; children?: ReactNode }>) {
    return (
        <div className="@container shrink-0 border-b">
            <div className="@container/bar flex h-12 items-center gap-2 px-4 @2xl:px-6">
                <BackButton back={back} />
                <div className="ms-auto flex items-center gap-2">
                    {children}
                </div>
            </div>
        </div>
    );
}
