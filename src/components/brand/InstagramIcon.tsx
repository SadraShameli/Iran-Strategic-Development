export function InstagramIcon({ className }: Readonly<{ className?: string }>) {
    return (
        <svg
            aria-hidden
            className={className}
            fill="none"
            height={24}
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            viewBox="0 0 24 24"
            width={24}
        >
            <rect height={20} rx={5} width={20} x={2} y={2} />
            <circle cx={12} cy={12} r={4} />
            <path d="M17.5 6.5h.01" />
        </svg>
    );
}
