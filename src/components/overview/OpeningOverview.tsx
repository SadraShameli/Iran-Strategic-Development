import { OpeningShape } from '~/components/moving/LongWait';
import { Skeleton } from '~/components/ui/skeleton';

const CARD_PLACEHOLDERS = ['pages', 'words', 'chapters', 'build'];

export function OpeningOverview() {
    return (
        <div className="flex flex-1 appear-late flex-col">
            <OverviewShapes />
        </div>
    );
}

export function OverviewShapes() {
    return (
        <OpeningShape className="@container/main flex flex-1 flex-col gap-4 page-inset">
            <Skeleton className="h-12.5 w-80 max-w-full" />
            <div className="grid grid-cols-2 gap-3 @3xl/main:grid-cols-4">
                {CARD_PLACEHOLDERS.map((key) => (
                    <Skeleton className="h-25 rounded-xl" key={key} />
                ))}
            </div>
            <div className="grid gap-4 @4xl/main:grid-cols-2">
                <Skeleton className="h-107 rounded-xl @4xl/main:h-128" />
                <Skeleton className="h-128 rounded-xl" />
            </div>
            <Skeleton className="h-96 rounded-xl" />
        </OpeningShape>
    );
}
