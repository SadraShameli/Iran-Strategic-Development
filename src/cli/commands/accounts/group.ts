import { defineCommand } from 'citty';

const group = defineCommand({
    meta: {
        description: 'Manage who can log in to the hosted dashboard',
        name: 'accounts',
    },
    subCommands: {
        add: async () => {
            const commandModule = await import('./add/command');
            return commandModule.default;
        },
        list: async () => {
            const commandModule = await import('./list/command');
            return commandModule.default;
        },
        password: async () => {
            const commandModule = await import('./password/command');
            return commandModule.default;
        },
        remove: async () => {
            const commandModule = await import('./remove/command');
            return commandModule.default;
        },
    },
});

export default group;
