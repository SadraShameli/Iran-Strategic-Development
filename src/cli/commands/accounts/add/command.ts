import type { ArgsDef, ParsedArgs } from 'citty';
import { z } from 'zod';

import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { emailInput } from '~/cli/commands/accounts/emailInput';
import { withAccounts } from '~/cli/commands/accounts/withAccounts';
import { readNewPassword } from '~/cli/readNewPassword';

const accountArgs = {
    email: {
        description: 'Email address the member logs in with',
        required: true,
        type: 'string',
    },
    name: {
        description: 'Name of the member',
        required: true,
        type: 'string',
    },
} as const satisfies ArgsDef;

const input = z.object({
    email: emailInput,
    name: z.string().trim().min(1),
});

class AddAccountCommand extends CliCommand<typeof accountArgs> {
    readonly args = accountArgs;
    readonly meta = {
        description: 'Create an account; the password is asked for, not typed',
        name: 'add',
    };

    protected async execute(
        args: ParsedArgs<typeof accountArgs>,
    ): Promise<void> {
        const { email, name } = this.parse(input, args);
        const password = await readNewPassword(`Password for ${email}`);
        await withAccounts((accounts) =>
            accounts.add({ email, name, password }),
        );
        ui.success(`${email} can log in now`);
    }
}

const command = new AddAccountCommand().toCommand();

export default command;
