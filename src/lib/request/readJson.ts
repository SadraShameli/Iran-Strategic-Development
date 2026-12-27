import { reach, RequestError } from '~/lib/request/requestFailure';

const NOT_FOUND = 404;

export async function readJson<T>(
    url: string,
    parse: (body: unknown) => null | T,
    signal?: AbortSignal,
): Promise<null | T> {
    const response = await reach(url, {
        headers: { Accept: 'application/json' },
        ...(signal && { signal }),
    });
    if (response.status === NOT_FOUND) return null;
    const value = response.ok ? parse(await response.json()) : null;
    if (value === null) throw RequestError.answered(response.status);
    return value;
}
