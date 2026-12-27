'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { MarkedText } from '~/components/book/MarkedText';
import { TabTitle } from '~/components/dashboard/TabTitle';
import { useEditing } from '~/components/editor/EditingProvider';
import {
    BreadcrumbItem,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '~/components/ui/breadcrumb';
import { CutText, CutTextTooltip } from '~/components/ui/cut-text';
import { useSnapshot } from '~/hooks/useSnapshot';
import { entryOfFile, parseEditRequest } from '~/lib/book/editing/editTargets';
import { fileName } from '~/lib/book/openName';

export function EditorCrumbs() {
    const { file } = parseEditRequest(useSearchParams());
    const { snapshot } = useSnapshot();
    const { openedTitle } = useEditing();
    const t = useTranslations('editor.picker');
    if (file === null) return null;
    const name = fileName(snapshot, file, t('manifest'), openedTitle);
    if (name === null) return null;
    const entry = snapshot ? entryOfFile(snapshot, file)?.entry : undefined;
    return (
        <>
            <TabTitle name={name} />
            <BreadcrumbSeparator className="hidden shrink-0 @lg/bar:flex" />
            <BreadcrumbItem className="min-w-0">
                <CutTextTooltip text={name}>
                    <BreadcrumbPage className="flex min-w-0">
                        <CutText
                            className="line-clamp-2 text-sm/tight whitespace-normal @2xl/bar:line-clamp-1 @2xl/bar:text-base"
                            text={name}
                        >
                            {entry?.label && entry.title ? (
                                <>
                                    <span className="@max-lg/bar:sr-only">
                                        <MarkedText text={entry.label} />:{' '}
                                    </span>
                                    <MarkedText text={entry.title} />
                                </>
                            ) : (
                                <MarkedText text={name} />
                            )}
                        </CutText>
                    </BreadcrumbPage>
                </CutTextTooltip>
            </BreadcrumbItem>
        </>
    );
}
