import { runCli } from '~/cli/base/run-cli';
import group from '~/cli/commands/email/group';

await runCli(group, 'email');
