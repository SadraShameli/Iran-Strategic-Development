import { defineCommand } from 'citty';

const group = defineCommand({
    meta: {
        description: 'Load the book and the research from a folder',
        name: 'content',
    },
    subCommands: {
        import: async () => {
            const commandModule = await import('./import/command');
            return commandModule.default;
        },
    },
});

export default group;
