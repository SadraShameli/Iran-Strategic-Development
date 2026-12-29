import { MEMBER_HEADER } from '~/lib/book/snapshot';
import { isText, orNull, shape } from '~/lib/guards';
import { reach, reachSoon, RequestError } from '~/lib/request/requestFailure';
import { HUMAN_TOKEN_HEADER } from '~/lib/site/humanCheck';

interface Session {
    readonly user: { readonly id: string };
}

const LOGIN_API = '/api/auth';
const isSession = orNull(
    shape<Session>({ user: shape<Session['user']>({ id: isText }) }),
);

export async function endSession(memberId: null | string): Promise<void> {
    expectOk(
        await post(
            'sign-out',
            {},
            memberId === null ? {} : { [MEMBER_HEADER]: memberId },
            reachSoon,
        ),
    );
}

export async function readMemberId(): Promise<null | string> {
    const response = await reachSoon(`${LOGIN_API}/get-session`, {
        cache: 'no-store',
    });
    expectOk(response);
    const session: unknown = await response.json();
    if (!isSession(session)) {
        throw RequestError.answered(response.status, 'unexpected answer');
    }
    return session?.user.id ?? null;
}

export function signIn(
    email: string,
    password: string,
    token: string,
): Promise<Response> {
    return post(
        'sign-in/email',
        { email, password },
        token === '' ? {} : { [HUMAN_TOKEN_HEADER]: token },
    );
}

function expectOk({ ok, status }: Response): void {
    if (!ok) throw RequestError.answered(status);
}

function post(
    path: string,
    body: object,
    headers: Readonly<Record<string, string>> = {},
    ask: (input: string, init: RequestInit) => Promise<Response> = reach,
): Promise<Response> {
    return ask(`${LOGIN_API}/${path}`, {
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...headers },
        method: 'POST',
    });
}
