import type { SourceBlock } from '~/lib/book/rules/blocks';

export interface RuleOutcome {
    readonly blocks: readonly SourceBlock[];
    readonly removed: readonly SourceBlock[];
}

export abstract class Rule {
    abstract apply(blocks: readonly SourceBlock[]): RuleOutcome;
}

export abstract class BlockRewriteRule extends Rule {
    protected abstract rewrite(block: SourceBlock): SourceBlock;

    apply(blocks: readonly SourceBlock[]): RuleOutcome {
        return {
            blocks: blocks.map((block) => this.rewrite(block)),
            removed: [],
        };
    }
}

export class RulePipeline {
    constructor(private readonly rules: readonly Rule[]) {}

    run(blocks: readonly SourceBlock[]): RuleOutcome {
        let current = blocks;
        const removed: SourceBlock[] = [];
        for (const rule of this.rules) {
            const outcome = rule.apply(current);
            current = outcome.blocks;
            removed.push(...outcome.removed);
        }
        return { blocks: current, removed };
    }
}
