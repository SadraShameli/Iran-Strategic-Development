import { cn } from 'cn';

export function LightTrail({
    className,
    story,
}: Readonly<{ className: string; story: string }>) {
    return (
        <span
            aria-hidden
            className={cn('front-trail', className)}
            data-story={story}
        >
            <span className="front-trail-head">
                <span className="front-trail-dot" />
            </span>
        </span>
    );
}
