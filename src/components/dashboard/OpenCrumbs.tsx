'use client';

import { useSearchParams } from 'next/navigation';

import { useOpenDocument } from '~/components/dashboard/OpenDocument';
import { TabTitle } from '~/components/dashboard/TabTitle';
import { parseSearchParams } from '~/components/search/searchLocation';
import {
    BreadcrumbItem,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '~/components/ui/breadcrumb';
import { CutText, CutTextTooltip } from '~/components/ui/cut-text';

export function DocumentCrumb() {
    const title = useOpenDocument();
    return title === null ? null : <OpenCrumb name={title} />;
}

export function SearchCrumb() {
    const { query } = parseSearchParams(useSearchParams());
    return query === '' ? <TabTitle name={null} /> : <OpenCrumb name={query} />;
}

function OpenCrumb({ name }: Readonly<{ name: string }>) {
    return (
        <>
            <TabTitle name={name} />
            <BreadcrumbSeparator className="hidden shrink-0 @lg/bar:flex" />
            <BreadcrumbItem className="min-w-0">
                <CutTextTooltip text={name}>
                    <BreadcrumbPage className="flex min-w-0">
                        <CutText text={name} />
                    </BreadcrumbPage>
                </CutTextTooltip>
            </BreadcrumbItem>
        </>
    );
}
