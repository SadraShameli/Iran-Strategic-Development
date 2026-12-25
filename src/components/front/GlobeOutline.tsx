const RADIUS = 100;
const HALF_FRAME = 114;
const MERIDIANS = [0.35, 0.72].map((share) => share * RADIUS);
const PARALLELS = [-0.6, -0.3, 0, 0.3, 0.6].map((share) => ({
    height: share * RADIUS,
    reach: Math.sqrt(1 - share ** 2) * RADIUS,
}));

export function GlobeOutline() {
    return (
        <svg
            aria-hidden
            className="front-globe-outline absolute inset-0 size-full fill-none stroke-border"
            viewBox={`${String(-HALF_FRAME)} ${String(-HALF_FRAME)} ${String(2 * HALF_FRAME)} ${String(2 * HALF_FRAME)}`}
        >
            <circle r={RADIUS} vectorEffect="non-scaling-stroke" />
            <path
                d={`M0 ${String(-RADIUS)}V${String(RADIUS)}`}
                vectorEffect="non-scaling-stroke"
            />
            {MERIDIANS.map((reach) => (
                <ellipse
                    key={reach}
                    rx={reach}
                    ry={RADIUS}
                    vectorEffect="non-scaling-stroke"
                />
            ))}
            {PARALLELS.map(({ height, reach }) => (
                <path
                    d={`M${String(-reach)} ${String(height)}H${String(reach)}`}
                    key={height}
                    vectorEffect="non-scaling-stroke"
                />
            ))}
        </svg>
    );
}
