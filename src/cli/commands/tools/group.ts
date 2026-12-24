import { defineCommand } from 'citty';

const group = defineCommand({
    meta: {
        description: 'Check the programs the research import needs',
        name: 'tools',
    },
    subCommands: {
        doctor: async () => {
            const commandModule = await import('./doctor/command');
            return commandModule.default;
        },
    },
});

export default group;
