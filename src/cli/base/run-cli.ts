import { type CommandDef, runMain } from 'citty';

import { findFlagFault } from './flag-fault';
import { ui } from './ui';

export async function runCli(
    root: CommandDef,
    name: string,
    rawArgs: readonly string[] = process.argv.slice(2),
): Promise<void> {
    const fault = await findFlagFault(rawArgs, root, name);
    if (fault === null) {
        await runMain(root, { rawArgs: [...rawArgs] });
        return;
    }
    ui.fail(fault);
    process.exitCode = 1;
}
