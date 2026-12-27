import type { ArgsDef } from 'citty';

import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { withAccounts } from '~/cli/commands/accounts/withAccounts';

const listArgs = {} as const satisfies ArgsDef;

class ListAccountsCommand extends CliCommand<typeof listArgs> {
    readonly args = listArgs;
    readonly meta = {
        description: 'List everyone who can log in',
        name: 'list',
    };

    protected async execute(): Promise<void> {
        const members = await withAccounts((accounts) => accounts.list());
        if (members.length === 0) ui.muted('Nobody has an account yet');
        for (const { createdAt, email, name } of members) {
            ui.line(
                `${email}  ${name}  since ${createdAt.toISOString().slice(0, 10)}`,
            );
        }
    }
}

const command = new ListAccountsCommand().toCommand();

export default command;
