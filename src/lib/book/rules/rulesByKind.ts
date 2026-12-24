import { DocumentKind } from '~/lib/book/corpus/enums';
import { joinBlocks, sourceBlocksOf } from '~/lib/book/rules/blocks';
import {
    ManuscriptHeadingRule,
    ManuscriptMetaRule,
} from '~/lib/book/rules/manuscriptRules';
import {
    LeftoverTextRule,
    ResearchHeadingRule,
} from '~/lib/book/rules/researchRules';
import { type Rule, RulePipeline } from '~/lib/book/rules/Rule';
import {
    EmptyHeaderTableRule,
    PersianLettersRule,
} from '~/lib/book/rules/textRules';

export interface CleanedDocument {
    readonly body: string;
    readonly removed: number;
}

const MANUSCRIPT_RULES: readonly Rule[] = [
    new PersianLettersRule(),
    new ManuscriptMetaRule(),
    new ManuscriptHeadingRule(),
    new EmptyHeaderTableRule(),
];

const RESEARCH_RULES: readonly Rule[] = [
    new PersianLettersRule(),
    new LeftoverTextRule(),
    new ResearchHeadingRule(),
    new EmptyHeaderTableRule(),
];

export const RULES_BY_KIND: Readonly<Record<DocumentKind, readonly Rule[]>> = {
    [DocumentKind.Audit]: RESEARCH_RULES,
    [DocumentKind.Cluster]: RESEARCH_RULES,
    [DocumentKind.ClusterAggregate]: RESEARCH_RULES,
    [DocumentKind.Comparative]: RESEARCH_RULES,
    [DocumentKind.Country]: RESEARCH_RULES,
    [DocumentKind.Manuscript]: MANUSCRIPT_RULES,
    [DocumentKind.Protocol]: RESEARCH_RULES,
    [DocumentKind.Rc]: RESEARCH_RULES,
    [DocumentKind.Topic]: RESEARCH_RULES,
    [DocumentKind.Unclassified]: RESEARCH_RULES,
};

export function cleanDocument(
    markdown: string,
    kind: DocumentKind,
): CleanedDocument {
    const outcome = new RulePipeline(RULES_BY_KIND[kind]).run(
        sourceBlocksOf(markdown),
    );
    return {
        body: joinBlocks(outcome.blocks),
        removed: outcome.removed.length,
    };
}
