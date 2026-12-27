import { ViewMode, type Zoom } from '~/components/book/viewer/types';
import { pageWidth } from '~/components/book/viewer/zoom';
import { OpeningShape } from '~/components/moving/LongWait';
import { Skeleton } from '~/components/ui/skeleton';

export interface PagePlaceholderProps {
    readonly mode: ViewMode;
    readonly zoom: Zoom;
}

export function PagePlaceholder({ mode, zoom }: PagePlaceholderProps) {
    const sides = mode === ViewMode.Spread ? ['next', 'previous'] : ['page'];
    return (
        <OpeningShape className="@container-size absolute inset-0 flex items-start justify-center overflow-hidden bg-muted/50 dark:bg-background">
            {sides.map((side) => (
                <Skeleton
                    className="mt-5 aspect-170/240 shrink-0 rounded-none bg-background dark:bg-card"
                    key={side}
                    style={{ width: pageWidth(zoom, sides.length) }}
                />
            ))}
        </OpeningShape>
    );
}
