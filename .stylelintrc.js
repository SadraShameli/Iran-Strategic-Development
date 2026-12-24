import stylelint from 'stylelint';

const TAILWIND_AT_RULES = [
    'apply',
    'config',
    'custom-variant',
    'import',
    'layer',
    'plugin',
    'reference',
    'responsive',
    'screen',
    'source',
    'tailwind',
    'theme',
    'utility',
    'variant',
];

const NO_COMMENTS = 'local/no-comments';
const ALLOWED_COMMENT =
    /^\s*(?:stylelint-(?:disable|enable)|prettier-ignore)\b/u;
const noCommentsMessages = stylelint.utils.ruleMessages(NO_COMMENTS, {
    rejected:
        'No comments: name things so the styles explain themselves. Only stylelint or prettier directives may stay.',
});

/**
@type {import('stylelint').Rule}
*/
const noComments = (enabled) => (root, result) => {
    if (!enabled) return;
    root.walkComments((comment) => {
        if (ALLOWED_COMMENT.test(comment.text)) return;
        stylelint.utils.report({
            message: noCommentsMessages.rejected,
            node: comment,
            result,
            ruleName: NO_COMMENTS,
        });
    });
};
noComments.ruleName = NO_COMMENTS;
noComments.messages = noCommentsMessages;

const config = {
    extends: 'stylelint-config-recommended',
    plugins: [
        'stylelint-order',
        stylelint.createPlugin(NO_COMMENTS, noComments),
    ],
    rules: {
        'at-rule-no-deprecated': null,
        'at-rule-no-unknown': [true, { ignoreAtRules: TAILWIND_AT_RULES }],
        'local/no-comments': true,
        'nesting-selector-no-missing-scoping-root': null,
        'order/order': [
            [
                'custom-properties',
                {
                    hasBlock: false,
                    name: 'apply',
                    type: 'at-rule',
                },
                'declarations',
                'rules',
            ],
        ],
        'order/properties-alphabetical-order': true,
        'selector-class-pattern': [
            '^[a-z]([-]?[a-z0-9]+)*(__[a-z0-9]([-]?[a-z0-9]+)*)?(--[a-z0-9]([-]?[a-z0-9]+)*)?$',
            {
                message: (selectorValue) =>
                    `Expected class selector "${selectorValue}" to match BEM CSS pattern.`,
                resolveNestedSelectors: true,
            },
        ],
    },
};

export default config;
