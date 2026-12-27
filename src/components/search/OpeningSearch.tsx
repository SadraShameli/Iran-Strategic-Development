import { OpeningShape } from '~/components/moving/LongWait';
import { Skeleton } from '~/components/ui/skeleton';

export function OpeningSearch() {
    return (
        <OpeningShape className="mx-auto flex w-full max-w-4xl appear-late flex-col gap-4 page-inset">
            <div className="flex flex-col gap-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-8 w-2/3" />
            </div>
        </OpeningShape>
    );
}
