export interface DatabasePlace {
    readonly databaseUrl: () => string;
    readonly isLive: () => Promise<boolean>;
}

const OWN_COMPUTER: ReadonlySet<string> = new Set([
    '[::1]',
    '127.0.0.1',
    'localhost',
]);

export async function isLiveDatabase({
    databaseUrl,
    isLive,
}: DatabasePlace): Promise<boolean> {
    const host = hostOf(new URL(databaseUrl()));
    return !OWN_COMPUTER.has(host) || isLive();
}

export function isOnServer(): boolean {
    const { NODE_ENV } = process.env;
    return NODE_ENV === 'production';
}

function hostOf({ hostname, searchParams }: URL): string {
    return searchParams.get('host') ?? hostname;
}
