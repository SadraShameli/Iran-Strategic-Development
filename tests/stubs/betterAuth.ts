import { vi } from 'vitest';

export interface StubSession {
    readonly user: { readonly email: string; readonly name: string };
}

export const SIGNED_IN: StubSession = {
    user: { email: 'reader@example.org', name: 'Reader' },
};

export const getSession = vi.fn<() => Promise<null | StubSession>>(() =>
    Promise.resolve(SIGNED_IN),
);

export const auth = { api: { getSession } };
