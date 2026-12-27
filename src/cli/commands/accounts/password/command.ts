import type { ArgsDef, ParsedArgs } from 'citty';

import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { emailInput } from '~/cli/commands/accounts/emailInput';
import { withAccounts } from '~/cli/commands/accounts/withAccounts';
import { readNewPassword } from '~/cli/readNewPassword';

const passwordArgs = {
    email: {
        description: 'Email address of the account',
        required: true,
        type: 'string',
    },
} as const satisfies ArgsDef;

class PasswordCommand extends CliCommand<typeof passwordArgs> {
    readonly args = passwordArgs;
    readonly meta = {
        description: 'Set a new password and log the member out everywhere',
        name: 'password',
    };

    protected async execute(
        args: ParsedArgs<typeof passwordArgs>,
    ): Promise<void> {
        const email = this.parse(emailInput, args.email);
        const password = await readNewPassword(`New password for ${email}`);
        await withAccounts((accounts) =>
            accounts.changePassword(email, password),
        );
        ui.success(`${email} has a new password`);
    }
}

const command = new PasswordCommand().toCommand();

export default command;
