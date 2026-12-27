import { OpeningShape } from '~/components/moving/LongWait';
import { Card, CardContent, CardHeader } from '~/components/ui/card';
import { Skeleton, SkeletonText } from '~/components/ui/skeleton';

export function OpeningEditor() {
    return (
        <div className="flex flex-col">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b toolbar-inset">
                <Skeleton className="h-7 w-24" />
                <Skeleton className="ms-auto h-7 w-20" />
            </div>
            <OpeningText />
        </div>
    );
}

export function OpeningPicker() {
    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 page-inset">
            <Card>
                <CardHeader>
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-full max-w-md" />
                </CardHeader>
                <CardContent>
                    <OpeningRows />
                </CardContent>
            </Card>
        </div>
    );
}

export function OpeningRows() {
    return (
        <OpeningShape className="flex flex-col gap-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
        </OpeningShape>
    );
}

export function OpeningText() {
    return (
        <OpeningShape className="flex flex-col gap-4 p-6" dir="rtl">
            <Skeleton className="h-6 w-1/2" />
            <SkeletonText lines={3} />
        </OpeningShape>
    );
}
