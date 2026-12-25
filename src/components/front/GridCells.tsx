import { seededRandom } from '~/components/front/scene/random';

interface GridCellsProps {
    readonly className?: string;
    readonly columns: number;
    readonly count: number;
    readonly id: string;
    readonly rows: number;
    readonly seed: number;
    readonly size: number;
}

export function GridCells({
    className,
    columns,
    count,
    id,
    rows,
    seed,
    size,
}: GridCellsProps) {
    const random = seededRandom(seed);
    const cells = Array.from({ length: count }, (_, index) => ({
        delay: (random() * 7).toFixed(1),
        duration: (3 + random() * 4).toFixed(1),
        key: index,
        x: Math.floor(random() * columns) * size + 1,
        y: Math.floor(random() * rows) * size + 1,
    }));
    return (
        <svg aria-hidden className={className}>
            <defs>
                <pattern
                    height={size}
                    id={id}
                    patternUnits="userSpaceOnUse"
                    width={size}
                >
                    <path
                        className="fill-none stroke-current opacity-[0.28] dark:opacity-[0.17]"
                        d={`M${String(size)} 0H0V${String(size)}`}
                    />
                </pattern>
            </defs>
            <rect fill={`url(#${id})`} height="100%" width="100%" />
            {cells.map(({ delay, duration, key, x, y }) => (
                <rect
                    className="front-cell"
                    height={size - 1}
                    key={key}
                    style={{
                        animationDelay: `-${delay}s`,
                        animationDuration: `${duration}s`,
                    }}
                    width={size - 1}
                    x={x}
                    y={y}
                />
            ))}
        </svg>
    );
}
