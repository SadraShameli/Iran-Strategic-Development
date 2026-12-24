import { type CommandDef, runMain } from 'citty';

import { ui } from '~/cli/ui';
import { findUnknownFlag, unknownFlagMessage } from '~/cli/unknownFlagGuard';

export async function runCli(root: CommandDef, name: string): Promise<void> {
    const unknownFlag = await findUnknownFlag(
        process.argv.slice(2),
        root,
        name,
    );
    if (unknownFlag === null) {
        await runMain(root);
        return;
    }
    ui.fail(unknownFlagMessage(unknownFlag));
    process.exitCode = 1;
}
