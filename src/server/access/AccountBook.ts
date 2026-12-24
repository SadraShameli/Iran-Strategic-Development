import 'server-only';

import { auth } from '~/server/better-auth';

export interface Account {
    readonly createdAt: Date;
    readonly email: string;
    readonly name: string;
}

export interface NewAccount {
    readonly email: string;
    readonly name: string;
    readonly password: string;
}

type AuthContext = Awaited<typeof auth.$context>;

const CREDENTIAL = 'credential';

export class AccountBook {
    static async open(): Promise<AccountBook> {
        return new AccountBook(await auth.$context);
    }

    constructor(private readonly context: AuthContext) {}

    async #hash(password: string): Promise<string> {
        const { config, hash } = this.context.password;
        const { maxPasswordLength, minPasswordLength } = config;
        if (
            password.length < minPasswordLength ||
            password.length > maxPasswordLength
        ) {
            throw new Error(
                `A password needs ${String(minPasswordLength)} to ${String(maxPasswordLength)} characters.`,
            );
        }
        return hash(password);
    }

    async #userId(email: string): Promise<string> {
        const found = await this.context.internalAdapter.findUserByEmail(email);
        if (!found) throw new Error(`There is no account for ${email}.`);
        return found.user.id;
    }

    async add({ email, name, password }: NewAccount): Promise<void> {
        const { internalAdapter } = this.context;
        if (await internalAdapter.findUserByEmail(email)) {
            throw new Error(`${email} already has an account.`);
        }
        const hash = await this.#hash(password);
        const { id } = await internalAdapter.createUser(
            { email, emailVerified: true, name },
            { method: 'email-password' },
        );
        try {
            await internalAdapter.linkAccount({
                accountId: id,
                password: hash,
                providerId: CREDENTIAL,
                userId: id,
            });
        } catch (error) {
            await internalAdapter.deleteUser(id);
            throw error;
        }
    }

    async changePassword(email: string, password: string): Promise<void> {
        const { internalAdapter } = this.context;
        const userId = await this.#userId(email);
        const hash = await this.#hash(password);
        if (!(await internalAdapter.findCredentialAccount(userId))) {
            throw new Error(
                `${email} has no password login. Remove the account and add it again.`,
            );
        }
        await internalAdapter.updatePassword(userId, hash);
        await internalAdapter.deleteUserSessions(userId);
    }

    async list(): Promise<Account[]> {
        const { internalAdapter } = this.context;
        const users = await internalAdapter.listUsers(
            await internalAdapter.countTotalUsers(),
            0,
            { direction: 'asc', field: 'email' },
        );
        return users.map(({ createdAt, email, name }) => ({
            createdAt,
            email,
            name,
        }));
    }

    async remove(email: string): Promise<void> {
        const userId = await this.#userId(email);
        await this.context.internalAdapter.deleteUserSessions(userId);
        await this.context.internalAdapter.deleteUser(userId);
    }
}
