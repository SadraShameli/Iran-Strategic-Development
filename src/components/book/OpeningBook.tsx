import { PagePlaceholder } from '~/components/book/PagePlaceholder';
import { ViewMode } from '~/components/book/viewer/types';
import { DEFAULT_ZOOM } from '~/components/book/viewer/zoom';
import { OpeningShape } from '~/components/moving/LongWait';
import { Skeleton } from '~/components/ui/skeleton';

export function OpeningBook() {
    return (
        <OpeningShape className="flex h-[calc(100svh-var(--header-height))] appear-late flex-col overflow-hidden bg-background [--bars-above:0px] md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b toolbar-inset">
                <Skeleton className="h-7 w-24" />
                <Skeleton className="mx-auto h-7 w-32" />
                <Skeleton className="h-7 w-20" />
            </div>
            <div className="relative min-h-0 flex-1">
                <PagePlaceholder
                    mode={ViewMode.Continuous}
                    zoom={DEFAULT_ZOOM}
                />
            </div>
        </OpeningShape>
    );
}
