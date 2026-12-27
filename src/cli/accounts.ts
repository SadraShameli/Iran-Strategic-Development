import { runCli } from '~/cli/base/run-cli';
import group from '~/cli/commands/accounts/group';

await runCli(group, 'accounts');
