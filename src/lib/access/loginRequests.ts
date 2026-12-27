import { reach, RequestError } from '~/lib/request/requestFailure';

const LOGIN_API = '/api/auth';

export async function endSession(): Promise<void> {
    expectOk(await post('sign-out', {}));
}

export async function hasSession(): Promise<boolean> {
    const response = await reach(`${LOGIN_API}/get-session`, {
        cache: 'no-store',
    });
    expectOk(response);
    return (await response.json()) !== null;
}

export function signIn(email: string, password: string): Promise<Response> {
    return post('sign-in/email', { email, password });
}

function expectOk({ ok, status }: Response): void {
    if (!ok) throw RequestError.answered(status);
}

function post(path: string, body: object): Promise<Response> {
    return reach(`${LOGIN_API}/${path}`, {
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
    });
}
