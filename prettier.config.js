/**
@type {import('prettier').Config & import('prettier-plugin-tailwindcss').PluginOptions}
*/
const config = {
    plugins: ['prettier-plugin-tailwindcss'],
    printWidth: 80,
    singleQuote: true,
    tabWidth: 4,
    tailwindFunctions: ['clsx', 'cva', 'cn'],
    tailwindStylesheet: './src/styles/globals.css',
};

export default config;
