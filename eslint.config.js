import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import prettier from 'eslint-config-prettier';
import betterTailwind from 'eslint-plugin-better-tailwindcss';
// @ts-expect-error - no types published
import drizzle from 'eslint-plugin-drizzle';
// @ts-expect-error - no types published
import jsxA11y from 'eslint-plugin-jsx-a11y';
import perfectionist from 'eslint-plugin-perfectionist';
// @ts-expect-error - no types published
import promise from 'eslint-plugin-promise';
import hooks from 'eslint-plugin-react-hooks';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import { builtinModules } from 'node:module';
import tseslint from 'typescript-eslint';

const ALIAS_IMPORT = {
    message:
        "Import through the ~/ alias (for example '~/lib/...'); only same-folder './' imports stay relative.",
    regex: String.raw`^\.\.(?:/|$)`,
};

const PURE_CORE_IMPORTS = [
    ALIAS_IMPORT,
    {
        message:
            'src/lib/book is the pure core: do I/O in src/server/book or src/cli.',
        regex: `^(?:node:|(?:${builtinModules.join('|')})(?:/|$))`,
    },
    {
        message:
            'src/lib/book is the pure core: no React, Next.js or PDF imports.',
        regex: '^(?:react|react-dom|next|pdfjs-dist)(?:/|$)',
    },
    {
        message:
            'src/lib/book is the pure core: terminal output belongs in src/cli.',
        regex: '^(?:chalk|ora|citty)(?:/|$)',
    },
    {
        message:
            'src/lib/book is the pure core: no server, CLI or env imports.',
        regex: '^~/(?:server|cli|env)(?:[/.]|$)',
    },
];

const STANDALONE_WEB_IMPORTS = [
    ALIAS_IMPORT,
    {
        message:
            'Browser code reaches the server through the API only: no database, auth, tRPC server or env imports.',
        regex: '^~/(?:env|server/db|server/better-auth|trpc/server)(?:[/.]|$)',
    },
];

const ASYNC_IO_ONLY = {
    message:
        'Use async I/O (node:fs/promises, Promise.all, streams): no *Sync calls in runtime code.',
};

const SYNC_IO_SELECTORS = [
    { ...ASYNC_IO_ONLY, selector: 'ImportSpecifier[imported.name=/Sync$/]' },
    { ...ASYNC_IO_ONLY, selector: 'CallExpression[callee.name=/Sync$/]' },
    {
        ...ASYNC_IO_ONLY,
        selector: 'CallExpression[callee.property.name=/Sync$/]',
    },
];

const NOT_IN_OLDER_SAFARI =
    'Not in Safari < 18.4: use spread, Array.from, new Promise or Map get/set.';

const BROWSER_UNSUPPORTED_PROPERTIES = [
    ['Iterator', 'from'],
    ['Map', 'groupBy'],
    ['Object', 'groupBy'],
    ['Promise', 'try'],
    ['Promise', 'withResolvers'],
].map(([object, property]) => ({
    message: NOT_IN_OLDER_SAFARI,
    object,
    property,
}));

const BROWSER_UNSUPPORTED_CALLS = [
    "CallExpression[callee.property.name='toArray']",
    'CallExpression[callee.property.name=/^getOrInsert(?:Computed)?$/]',
    "CallExpression[callee.property.name=/^(?:drop|every|filter|find|flatMap|forEach|map|reduce|some|take)$/][callee.object.callee.property.name=/^(?:entries|keys|matchAll|values)$/]:not([callee.object.callee.object.name='Object'])",
].map((selector) => ({ message: NOT_IN_OLDER_SAFARI, selector }));

const NEWER_API_SUGGESTIONS = [
    'unicorn/prefer-get-or-insert-computed',
    'unicorn/prefer-group-by',
    'unicorn/prefer-iterator-helpers',
    'unicorn/prefer-iterator-to-array',
    'unicorn/prefer-iterator-to-array-at-end',
    'unicorn/prefer-iterator-zip',
    'unicorn/prefer-promise-try',
    'unicorn/prefer-promise-with-resolvers',
];

const ALLOWED_COMMENT =
    /^(?:\/ <reference |\s*(?:@ts-expect-error|eslint-(?:disable|enable)|prettier-ignore|stylelint-(?:disable|enable))\b|\*\s*@(?:type|satisfies|typedef|import)\b)/u;

/**
@type {import('eslint').Rule.RuleModule}
*/
const noComments = {
    create(context) {
        return {
            Program() {
                for (const comment of context.sourceCode.getAllComments()) {
                    const { loc } = comment;
                    if (loc && !ALLOWED_COMMENT.test(comment.value)) {
                        context.report({ loc, messageId: 'comment' });
                    }
                }
            },
        };
    },
    meta: {
        messages: {
            comment:
                'No comments: name things so the code explains itself. Only type helpers and linter or formatter directives may stay.',
        },
        schema: [],
        type: 'suggestion',
    },
};

const local = { rules: { 'no-comments': noComments } };

/**
@type {(prefix: string, rules?: Record<string, unknown>) => Record<string, 'off'>}
*/
const allRulesOff = (prefix, rules = {}) =>
    Object.fromEntries(
        Object.keys(rules).map((name) => [`${prefix}/${name}`, 'off']),
    );

const config = defineConfig(
    {
        ignores: [
            '.cache',
            '.next',
            '.next-e2e',
            'build',
            'content',
            'coverage',
            'dist',
            'drizzle',
            'fonts',
            'next-env.d.ts',
            'node_modules',
            'out',
            'public',
        ],
    },
    {
        extends: [
            js.configs.recommended,
            ...tseslint.configs.strictTypeChecked,
            ...tseslint.configs.stylisticTypeChecked,
            unicorn.configs.recommended,
            promise.configs['flat/recommended'],
            perfectionist.configs['recommended-natural'],
            prettier,
        ],
        files: ['**/*.ts', '**/*.tsx'],
        languageOptions: { parserOptions: { projectService: true } },
        plugins: {
            '@next/next': nextPlugin,
            drizzle,
            'jsx-a11y': jsxA11y,
            // @ts-expect-error - react-hooks 7 types clash with ESLint 10's Plugin type
            'react-hooks': hooks,
        },
        rules: {
            ...nextPlugin.configs.recommended.rules,
            ...nextPlugin.configs['core-web-vitals'].rules,
            ...jsxA11y.flatConfigs.recommended.rules,
            '@typescript-eslint/array-type': 'off',
            '@typescript-eslint/consistent-type-definitions': 'off',

            '@typescript-eslint/consistent-type-imports': [
                'warn',
                { fixStyle: 'inline-type-imports', prefer: 'type-imports' },
            ],
            '@typescript-eslint/no-confusing-void-expression': [
                'error',
                { ignoreArrowShorthand: true },
            ],
            '@typescript-eslint/no-misused-promises': [
                'error',
                { checksVoidReturn: { attributes: false } },
            ],
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_' },
            ],
            '@typescript-eslint/require-await': 'off',
            '@typescript-eslint/restrict-template-expressions': [
                'error',
                { allowBoolean: true, allowNumber: true },
            ],
            '@typescript-eslint/switch-exhaustiveness-check': 'error',

            'drizzle/enforce-delete-with-where': [
                'error',
                { drizzleObjectName: ['db', 'ctx.db'] },
            ],
            'drizzle/enforce-update-with-where': [
                'error',
                { drizzleObjectName: ['db', 'ctx.db'] },
            ],
            'no-empty': ['error', { allowEmptyCatch: true }],
            'perfectionist/sort-classes': 'off',
            'perfectionist/sort-enums': 'off',
            'promise/always-return': 'off',
            'promise/catch-or-return': 'off',
            'react-hooks/exhaustive-deps': 'warn',
            'react-hooks/rules-of-hooks': 'error',
            'unicorn/filename-case': [
                'error',
                {
                    cases: {
                        camelCase: true,
                        kebabCase: true,
                        pascalCase: true,
                    },
                    ignore: [/^\[.+\]/u, /\.d\.ts$/u],
                },
            ],
            'unicorn/name-replacements': 'off',
            'unicorn/no-array-callback-reference': 'off',
            'unicorn/no-array-reduce': 'off',
            'unicorn/no-nested-ternary': 'off',
            'unicorn/no-null': 'off',

            'unicorn/number-literal-case': 'off',
            'unicorn/prefer-global-this': 'off',
            'unicorn/prefer-spread': 'off',
        },
    },
    {
        extends: [
            js.configs.recommended,
            ...tseslint.configs.recommended,
            unicorn.configs.recommended,
            perfectionist.configs['recommended-natural'],
            prettier,
        ],
        files: ['**/*.{js,mjs,cjs}'],
        languageOptions: { globals: globals.node },
        rules: {
            'no-empty': ['error', { allowEmptyCatch: true }],
            'perfectionist/sort-classes': 'off',
            'unicorn/name-replacements': 'off',
            'unicorn/no-null': 'off',
            'unicorn/prefer-module': 'off',
        },
    },
    {
        files: ['src/**/*.ts', 'src/**/*.tsx'],
        rules: {
            'no-restricted-imports': ['error', { patterns: [ALIAS_IMPORT] }],
            'no-restricted-syntax': ['error', ...SYNC_IO_SELECTORS],
        },
    },
    {
        files: ['src/{app,components,hooks,lib}/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-properties': [
                'error',
                ...BROWSER_UNSUPPORTED_PROPERTIES,
            ],
            'no-restricted-syntax': [
                'error',
                ...SYNC_IO_SELECTORS,
                ...BROWSER_UNSUPPORTED_CALLS,
            ],
            ...Object.fromEntries(
                NEWER_API_SUGGESTIONS.map((rule) => [rule, 'off']),
            ),
        },
    },
    {
        files: ['src/lib/book/**/*.ts', 'src/lib/book/**/*.tsx'],
        rules: {
            'no-restricted-imports': ['error', { patterns: PURE_CORE_IMPORTS }],
        },
    },
    {
        files: [
            String.raw`src/app/\[locale\]/**/*.{ts,tsx}`,
            'src/app/api/{book,research}/**/*.ts',
            'src/components/**/*.{ts,tsx}',
            'src/hooks/**/*.{ts,tsx}',
        ],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: STANDALONE_WEB_IMPORTS },
            ],
        },
    },
    {
        extends: [tseslint.configs.disableTypeChecked],
        files: ['src/components/ui/**/*.ts', 'src/components/ui/**/*.tsx'],
        rules: {
            ...allRulesOff('perfectionist', perfectionist.rules),
            ...allRulesOff('unicorn', unicorn.rules),
        },
    },
    {
        files: ['src/**/*.{ts,tsx}', 'tests/**/*.tsx'],
        plugins: { 'better-tailwindcss': betterTailwind },
        rules: {
            'better-tailwindcss/enforce-canonical-classes': [
                'error',
                { entryPoint: 'src/styles/globals.css' },
            ],
        },
    },
    {
        files: ['**/*.{ts,tsx,js,mjs,cjs}'],
        plugins: { local },
        rules: { 'local/no-comments': 'error' },
    },
    {
        linterOptions: { reportUnusedDisableDirectives: true },
    },
);

export default config;
