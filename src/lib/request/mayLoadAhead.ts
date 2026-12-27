interface Line {
    readonly effectiveType?: string;
    readonly saveData?: boolean;
}

const FAST_LINE = '4g';

export function mayLoadAhead(): boolean {
    const { connection }: Navigator & { readonly connection?: Line } =
        navigator;
    return (
        connection?.saveData !== true &&
        (connection?.effectiveType ?? FAST_LINE) === FAST_LINE
    );
}
