import type { ArgsDef, ParsedArgs } from 'citty';

import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { emailInput } from '~/cli/commands/accounts/emailInput';
import { withAccounts } from '~/cli/commands/accounts/withAccounts';

const accountArgs = {
    email: {
        description: 'Email address of the account',
        required: true,
        type: 'string',
    },
} as const satisfies ArgsDef;

class RemoveAccountCommand extends CliCommand<typeof accountArgs> {
    readonly args = accountArgs;
    readonly meta = {
        description: 'Delete an account and log the member out everywhere',
        name: 'remove',
    };

    protected async execute(
        args: ParsedArgs<typeof accountArgs>,
    ): Promise<void> {
        const email = this.parse(emailInput, args.email);
        await withAccounts((accounts) => accounts.remove(email));
        ui.success(`${email} no longer has an account`);
    }
}

const command = new RemoveAccountCommand().toCommand();

export default command;
