import { defineCommand } from 'citty';

import { runCli } from '~/cli/base/run-cli';

export const main = defineCommand({
    meta: {
        description:
            'Administer the accounts, the book, its research archive and the mail',
        name: 'cli',
        version: '0.1.0',
    },
    subCommands: {
        accounts: async () => {
            const commandModule = await import('./commands/accounts/group');
            return commandModule.default;
        },
        content: async () => {
            const commandModule = await import('./commands/content/group');
            return commandModule.default;
        },
        corpus: async () => {
            const commandModule = await import('./commands/corpus/group');
            return commandModule.default;
        },
        email: async () => {
            const commandModule = await import('./commands/email/group');
            return commandModule.default;
        },
        seed: async () => {
            const commandModule = await import('./commands/seed/group');
            return commandModule.default;
        },
        tools: async () => {
            const commandModule = await import('./commands/tools/group');
            return commandModule.default;
        },
    },
});

const isEntryPoint: unknown = Reflect.get(import.meta, 'main');

if (isEntryPoint === true) await runCli(main, 'cli');
