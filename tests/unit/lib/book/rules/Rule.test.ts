import { describe, expect, it } from 'vitest';

import { DocumentKind } from '~/lib/book/corpus/enums';
import { blockOf, type SourceBlock } from '~/lib/book/rules/blocks';
import { ManuscriptHeadingRule } from '~/lib/book/rules/manuscriptRules';
import { ResearchHeadingRule } from '~/lib/book/rules/researchRules';
import { Rule, type RuleOutcome, RulePipeline } from '~/lib/book/rules/Rule';
import { cleanDocument, RULES_BY_KIND } from '~/lib/book/rules/rulesByKind';

class DropFirst extends Rule {
    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        return { blocks: blocks.slice(1), removed: blocks.slice(0, 1) };
    }
}

class Upper extends Rule {
    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        return {
            blocks: blocks.map((block) =>
                blockOf(...block.lines.map((line) => line.toUpperCase())),
            ),
            removed: [],
        };
    }
}

describe('RulePipeline', () => {
    it('runs the rules in order and collects every removed block', () => {
        const pipeline = new RulePipeline([
            new DropFirst(),
            new Upper(),
            new DropFirst(),
        ]);

        expect(
            pipeline.run([blockOf('a'), blockOf('b'), blockOf('c')]),
        ).toEqual({
            blocks: [blockOf('C')],
            removed: [blockOf('a'), blockOf('B')],
        });
    });
});

describe('RULES_BY_KIND', () => {
    it('gives manuscripts the chapter rules and every other kind the research rules', () => {
        for (const kind of Object.values(DocumentKind)) {
            const rules = RULES_BY_KIND[kind];
            const expected =
                kind === DocumentKind.Manuscript
                    ? ManuscriptHeadingRule
                    : ResearchHeadingRule;

            expect(rules.some((rule) => rule instanceof expected)).toBe(true);
        }
    });
});

describe('cleanDocument', () => {
    it('cleans Markdown with the rules of its kind and counts what it removed', () => {
        const cleaned = cleanDocument(
            '# **فصل ششم**\n\n# **پشت‌بام**\n\nاين نسخه، نسخه نهایی است.\n\nمتن.\n',
            DocumentKind.Manuscript,
        );

        expect(cleaned).toEqual({
            body: '# فصل ششم: پشت‌بام\n\nمتن.\n',
            removed: 1,
        });
    });
});
