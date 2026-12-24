import { defineCommand } from 'citty';

const group = defineCommand({
    meta: {
        description:
            'Work with the Google Drive export of the research documents',
        name: 'corpus',
    },
    subCommands: {
        import: async () => {
            const commandModule = await import('./import/command');
            return commandModule.default;
        },
    },
});

export default group;
