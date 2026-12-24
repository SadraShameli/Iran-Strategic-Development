import 'server-only';

const HIDDEN_QUERY = 'A database query failed';
const QUERY_TEXT = /Failed query:[\s\S]*$/u;

export function describeError(error: unknown): string {
    const reasons = chainOf(error).map(reasonOf);
    return reasons.length === 0
        ? 'Unknown error'
        : reasons.join('; caused by ');
}

export function isQueryError(error: Error): boolean {
    return QUERY_TEXT.test(error.message);
}

export function withoutQuery(text: string): string {
    return text.replace(QUERY_TEXT, () => HIDDEN_QUERY);
}

function chainOf(error: unknown): Error[] {
    const chain: Error[] = [];
    let current = error;
    while (current instanceof Error && !chain.includes(current)) {
        chain.push(current);
        current = current.cause;
    }
    return chain;
}

function reasonOf(error: Error): string {
    const code =
        'code' in error && typeof error.code === 'string'
            ? ` ${error.code}`
            : '';
    return `${error.name}${code}: ${withoutQuery(error.message)}`;
}
