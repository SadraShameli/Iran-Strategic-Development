'use client';

import { useSearchParams } from 'next/navigation';

import { Persian } from '~/components/book/Persian';
import {
    BreadcrumbItem,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '~/components/ui/breadcrumb';
import { useSnapshot } from '~/hooks/useSnapshot';
import { entryOfFile, parseEditRequest } from '~/lib/book/editing/editTargets';

export function EditorCrumbs() {
    const { file } = parseEditRequest(useSearchParams());
    const { snapshot } = useSnapshot();
    if (file === null) return null;
    const found = snapshot ? entryOfFile(snapshot, file) : null;
    return (
        <>
            <BreadcrumbSeparator className="hidden shrink-0 @lg/bar:flex" />
            <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="min-w-0">
                    {found ? (
                        <Persian className="block truncate">
                            {found.entry.title
                                ? `${found.entry.label}: ${found.entry.title}`
                                : found.entry.label}
                        </Persian>
                    ) : (
                        <span
                            className="block truncate font-mono text-sm"
                            dir="ltr"
                        >
                            {file.replace('content/book/', '')}
                        </span>
                    )}
                </BreadcrumbPage>
            </BreadcrumbItem>
        </>
    );
}
