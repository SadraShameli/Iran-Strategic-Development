import { defineCommand } from 'citty';

const group = defineCommand({
    meta: {
        description: 'Load the book, the research and the translated titles',
        name: 'content',
    },
    subCommands: {
        import: async () => {
            const commandModule = await import('./import/command');
            return commandModule.default;
        },
        titles: async () => {
            const commandModule = await import('./titles/command');
            return commandModule.default;
        },
    },
});

export default group;
